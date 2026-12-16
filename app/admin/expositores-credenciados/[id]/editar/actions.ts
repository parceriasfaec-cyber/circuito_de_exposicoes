"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { lerDadosBancarios } from "@/lib/dadosBancarios";
import { ESPECIES, nomeProprio, UFS } from "@/lib/credExpositores";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";
import { soDigitos } from "@/lib/texto";

export type EstadoEdicao = { erro?: string; n?: number; valores?: Record<string, string> };

const limpo = (s: string) => s.trim().replace(/\s+/g, " ");

/** O administrador corrige os dados de um credenciado. O CPF não muda (é a chave do expositor). */
export async function salvarEdicao(_: EstadoEdicao, form: FormData): Promise<EstadoEdicao> {
  if (!(await ehAdmin())) redirect("/admin");
  const valores: Record<string, string> = {};
  form.forEach((v, k) => { if (typeof v === "string") valores[k] = v; });
  const falha = (erro: string): EstadoEdicao => ({ erro, n: Date.now(), valores });
  const get = (c: string) => String(form.get(c) ?? "");

  const id = get("id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return falha("Credenciamento não encontrado.");
  const [cred] = await sql()<{ expositor_id: string }[]>`select expositor_id from expositores_credenciamento where id = ${id}`;
  if (!cred) return falha("Credenciamento não encontrado.");

  const nome = nomeProprio(limpo(get("nome"))).slice(0, 120);
  if (nome.split(" ").filter((p) => p.length > 1).length < 2) return falha("Digite o nome completo.");
  const email = limpo(get("email")).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return falha("E-mail inválido.");
  const [outro] = await sql()`select 1 from expositores_cadastro where lower(email) = ${email} and id <> ${cred.expositor_id}`;
  if (outro) return falha("Este e-mail já está em outro cadastro.");
  const telefone = soDigitos(get("telefone"));
  if (telefone.length < 10 || telefone.length > 11) return falha("Contato inválido. Digite o DDD e o número.");
  const endereco = limpo(get("endereco")).slice(0, 200);
  if (endereco.length < 5) return falha("Digite o endereço.");
  const cep = soDigitos(get("cep"));
  if (cep.length !== 8) return falha("CEP inválido. Digite os 8 números.");
  const cidade = limpo(get("cidade")).slice(0, 80);
  if (cidade.length < 2) return falha("Digite a cidade.");
  const estado = get("estado").toUpperCase();
  if (!(UFS as readonly string[]).includes(estado)) return falha("Escolha o estado.");
  const fazenda = limpo(get("fazenda")).slice(0, 100) || null;
  const rebanho = limpo(get("rebanho")).slice(0, 100) || null;

  const banco = lerDadosBancarios(get, true);
  if ("erro" in banco) return falha(banco.erro);
  const b = banco.dados;

  // Animais: linhas existentes (com id) podem ser mudadas ou removidas; linhas novas entram sem id.
  const total = Math.min(Number(get("animais_total")) || 0, 60);
  const existentes: { id: string; especie: string; raca: string }[] = [];
  const novos: { especie: string; raca: string }[] = [];
  const removidos: string[] = [];
  const vistos = new Set<string>();
  for (let i = 0; i < total; i++) {
    const aid = get(`a_id_${i}`);
    const especie = get(`a_esp_${i}`);
    const raca = limpo(get(`a_raca_${i}`)).slice(0, 60);
    const remover = get(`a_rem_${i}`) === "1";
    if (aid) {
      if (!/^[0-9a-f-]{36}$/i.test(aid)) continue;
      if (remover) { removidos.push(aid); continue; }
    } else if (!raca || remover) continue;
    if (!ESPECIES.some((e) => e.id === especie)) return falha("Escolha a espécie em todas as linhas de animais.");
    if (raca.length < 2) return falha("Digite a raça em todas as linhas de animais.");
    const chave = `${especie}|${raca.toLowerCase()}`;
    if (vistos.has(chave)) return falha(`A raça ${raca} está repetida. Tire a linha repetida.`);
    vistos.add(chave);
    if (aid) existentes.push({ id: aid, especie, raca }); else novos.push({ especie, raca });
  }
  // A raça precisa estar na lista da espécie (só uma raça antiga que já estava salva sem mudar pode ficar fora).
  const lista = await sql()<{ especie: string; nome: string }[]>`select especie, nome from expositores_racas`;
  const naLista = (e: string, r: string) => lista.some((x) => x.especie === e && x.nome.toLowerCase() === r.toLowerCase());
  const antigas = await sql()<{ id: string; especie: string; raca: string }[]>`select id, especie, raca from expositores_previsao where credenciamento_id = ${id}`;
  for (const a of novos) if (!naLista(a.especie, a.raca)) return falha(`A raça ${a.raca} não está na lista. Escolha uma raça da lista.`);
  for (const a of existentes) {
    const antes = antigas.find((x) => x.id === a.id);
    const igual = antes && antes.especie === a.especie && antes.raca.toLowerCase() === a.raca.toLowerCase();
    if (!igual && !naLista(a.especie, a.raca)) return falha(`A raça ${a.raca} não está na lista. Escolha uma raça da lista.`);
  }
  if (existentes.length + novos.length === 0) return falha("Deixe pelo menos um animal na lista.");

  try {
    await sql().begin(async (tx) => {
      await tx`
        update expositores_cadastro set nome = ${nome}, email = ${email}, telefone = ${telefone}, endereco = ${endereco}, cep = ${cep},
          cidade = ${cidade}, estado = ${estado}, fazenda = ${fazenda}, rebanho = ${rebanho}, atualizado_em = now()
        where id = ${cred.expositor_id}`;
      await tx`
        update expositores_credenciamento set banco = ${b.banco}, agencia = ${b.agencia}, conta = ${b.conta}, pix_tipo = ${b.pix_tipo}, pix_chave = ${b.pix_chave},
          conta_terceiro_nome = ${b.conta_terceiro_nome}, conta_terceiro_parentesco = ${b.conta_terceiro_parentesco}, atualizado_em = now()
        where id = ${id}`;
      for (const r of removidos) await tx`delete from expositores_previsao where id = ${r} and credenciamento_id = ${id}`;
      for (const a of existentes) await tx`update expositores_previsao set especie = ${a.especie}, raca = ${a.raca} where id = ${a.id} and credenciamento_id = ${id}`;
      for (const a of novos) await tx`insert into expositores_previsao (credenciamento_id, especie, raca) values (${id}, ${a.especie}, ${a.raca})`;
    });
  } catch {
    return falha("Não foi possível salvar. Tente de novo.");
  }
  revalidatePath("/admin/expositores-credenciados");
  const ano = get("ano_lista");
  redirect(`/admin/expositores-credenciados${ano ? `?ano=${encodeURIComponent(ano)}` : ""}`);
}
