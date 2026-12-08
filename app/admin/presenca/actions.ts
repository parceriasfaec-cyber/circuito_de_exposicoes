"use server";

import { anoCredenciamento } from "@/lib/credenciamento";
import { sql, tentar } from "@/lib/db";
import { ehAdmin, ehEquipe } from "@/lib/sessao";
import { cpfValido, nomeProprio, soDigitos } from "@/lib/texto";

const UUID = /^[0-9a-f-]{36}$/i;

export type ResultadoPresenca =
  | { ok: true; jaEstava: boolean; id: string; nome: string; municipio: string; codigo: string; hora: string; marcadoEm: string }
  | { ok: false; erro: string };

const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { timeZone: "America/Fortaleza", hour: "2-digit", minute: "2-digit" });

/** Marca a presença na hora: pelo ID de 5 dígitos (digitado) ou pelo expositor escolhido na busca por nome. */
export async function marcarPresenca(cicloId: string, quem: { codigo?: string; id?: string }): Promise<ResultadoPresenca> {
  if (!(await ehEquipe())) return { ok: false, erro: "Sua sessão expirou. Entre de novo no painel." };
  if (!UUID.test(cicloId)) return { ok: false, erro: "Escolha o ciclo." };
  const codigo = (quem.codigo ?? "").replace(/\D/g, "");
  if (!quem.id && !/^\d{5}$/.test(codigo)) return { ok: false, erro: "O ID tem 5 números. Confira e digite de novo." };
  if (quem.id && !UUID.test(quem.id)) return { ok: false, erro: "Expositor não encontrado." };

  const db = sql();
  const [p] = quem.id
    ? await db<{ id: string; nome: string; municipio: string; codigo: string }[]>`select id, nome, municipio, codigo from produtores where id = ${quem.id}`
    : await db<{ id: string; nome: string; municipio: string; codigo: string }[]>`select id, nome, municipio, codigo from produtores where codigo = ${codigo}`;
  if (!p) return { ok: false, erro: `Nenhum expositor com o ID ${codigo}. Confira o número ou busque pelo nome.` };

  const [novo] = await db<{ marcado_em: Date }[]>`
    insert into presencas (ciclo_id, produtor_id) values (${cicloId}, ${p.id})
    on conflict do nothing returning marcado_em`;
  const [r] = novo
    ? [novo]
    : await db<{ marcado_em: Date }[]>`select marcado_em from presencas where ciclo_id = ${cicloId} and produtor_id = ${p.id}`;

  return { ok: true, jaEstava: !novo, id: p.id, nome: p.nome, municipio: p.municipio, codigo: p.codigo, hora: hora(r.marcado_em), marcadoEm: new Date(r.marcado_em).toISOString() };
}

/** Já avaliou alguma exposição do ciclo ou já votou nos municípios: a presença dele não pode mais ser tirada. */
const AVALIOU_NO_CICLO = (cicloId: string, ano: number) => sql()`
  (exists (select 1 from avaliacoes a join exposicoes e on e.id = a.exposicao_id
           where a.produtor_id = presencas.produtor_id and e.ciclo_id = ${cicloId})
   or exists (select 1 from votos_cidades v where v.produtor_id = presencas.produtor_id and v.ano = ${ano}))`;

/** Tira a presença de todos no ciclo (botão "Desmarcar todos"), menos de quem já avaliou ou votou nos municípios. */
export async function desmarcarTodasPresencas(cicloId: string): Promise<{ ok: boolean; mantidos: number }> {
  if (!(await ehAdmin())) return { ok: false, mantidos: 0 };
  if (!UUID.test(cicloId)) return { ok: false, mantidos: 0 };
  const ano = await anoCredenciamento();
  await sql()`delete from presencas where ciclo_id = ${cicloId} and not ${AVALIOU_NO_CICLO(cicloId, ano)}`;
  const [{ n }] = await sql()<{ n: number }[]>`select count(*)::int n from presencas where ciclo_id = ${cicloId}`;
  return { ok: true, mantidos: n };
}

/** Desfaz uma presença marcada por engano. */
export async function desmarcarPresenca(cicloId: string, produtorId: string): Promise<{ ok: boolean; erro?: string }> {
  if (!(await ehEquipe())) return { ok: false, erro: "Sua sessão expirou. Entre de novo no painel." };
  if (!UUID.test(cicloId) || !UUID.test(produtorId)) return { ok: false, erro: "Expositor não encontrado." };
  const ano = await anoCredenciamento();
  const apagadas = await sql()`
    delete from presencas where ciclo_id = ${cicloId} and produtor_id = ${produtorId} and not ${AVALIOU_NO_CICLO(cicloId, ano)}`;
  if (apagadas.count === 0) return { ok: false, erro: "Este expositor já avaliou ou votou nos municípios: a presença dele não pode ser desmarcada." };
  return { ok: true };
}

const MAX_PROCURACAO = 4 * 1024 * 1024; // 4 MB (limite de envio da hospedagem)
const TIPOS_PROCURACAO = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** Marca a presença do expositor por um representante (nome, empresa e CPF) e guarda a procuração, se já veio. */
export async function marcarPresencaRepresentante(cicloId: string, produtorId: string, dados: FormData): Promise<{ ok: true; hora: string; marcadoEm: string } | { ok: false; erro: string }> {
  if (!(await ehEquipe())) return { ok: false, erro: "Sua sessão expirou. Entre de novo no painel." };
  if (!UUID.test(cicloId) || !UUID.test(produtorId)) return { ok: false, erro: "Expositor não encontrado." };
  const nome = nomeProprio(String(dados.get("nome") ?? "").trim());
  const empresa = String(dados.get("empresa") ?? "").trim() || null;
  const cpf = soDigitos(String(dados.get("cpf") ?? ""));
  if (nome.split(/\s+/).filter(Boolean).length < 2) return { ok: false, erro: "Escreva o nome completo do representante." };
  if (!cpfValido(cpf)) return { ok: false, erro: "O CPF do representante não é válido. Confira os números." };
  const arquivo = dados.get("procuracao");
  const arq = arquivo instanceof File && arquivo.size > 0 ? arquivo : null;
  const temArquivo = arq !== null;
  if (temArquivo) {
    if (arq.size > MAX_PROCURACAO) return { ok: false, erro: "A procuração passa de 4 MB. Envie um arquivo menor." };
    if (!TIPOS_PROCURACAO.includes(arq.type)) return { ok: false, erro: "A procuração deve ser PDF ou foto (JPG, PNG)." };
  }
  const bytes = arq ? Buffer.from(await arq.arrayBuffer()) : null;
  try {
    // "tentar" desiste de uma conexão travada (comum depois de um tempo parado) e repete em outra: o salvamento é seguro de repetir.
    return await tentar(async () => {
    const db = sql();
    const [existe] = await db<{ n: number }[]>`select count(*)::int n from produtores where id = ${produtorId}`;
    if (!existe.n) return { ok: false as const, erro: "Expositor não encontrado." };
    const [r] = await db<{ marcado_em: Date }[]>`
      insert into presencas (ciclo_id, produtor_id, representante_nome, representante_empresa, representante_cpf)
      values (${cicloId}, ${produtorId}, ${nome}, ${empresa}, ${cpf})
      on conflict (ciclo_id, produtor_id) do update
        set representante_nome = excluded.representante_nome, representante_empresa = excluded.representante_empresa, representante_cpf = excluded.representante_cpf
      returning marcado_em`;
    if (bytes) {
      await db`
        insert into presencas_procuracao (ciclo_id, produtor_id, nome_arquivo, tipo, dados)
        values (${cicloId}, ${produtorId}, ${arq!.name.slice(0, 120)}, ${arq!.type}, ${bytes})
        on conflict (ciclo_id, produtor_id) do update
          set nome_arquivo = excluded.nome_arquivo, tipo = excluded.tipo, dados = excluded.dados, enviado_em = now()`;
    }
    return { ok: true as const, hora: hora(r.marcado_em), marcadoEm: new Date(r.marcado_em).toISOString() };
    }, 15000);
  } catch (e) {
    console.error("[representante]", e);
    const msg = String((e as Error)?.message ?? "");
    if (/representante_|presencas_procuracao|does not exist/i.test(msg)) return { ok: false, erro: "O banco ainda não tem os campos do representante. Rode o SQL 2026-12-01_presenca_representante.sql no Supabase." };
    return { ok: false, erro: "Não foi possível salvar o representante: " + msg.slice(0, 160) };
  }
}

/** Volta a presença para "o próprio expositor" (tira o representante e a procuração). */
export async function tirarRepresentante(cicloId: string, produtorId: string): Promise<{ ok: boolean; erro?: string }> {
  if (!(await ehEquipe())) return { ok: false, erro: "Sua sessão expirou. Entre de novo no painel." };
  if (!UUID.test(cicloId) || !UUID.test(produtorId)) return { ok: false, erro: "Expositor não encontrado." };
  const db = sql();
  await db`delete from presencas_procuracao where ciclo_id = ${cicloId} and produtor_id = ${produtorId}`;
  await db`update presencas set representante_nome = null, representante_empresa = null, representante_cpf = null where ciclo_id = ${cicloId} and produtor_id = ${produtorId}`;
  return { ok: true };
}
