"use server";

import { redirect } from "next/navigation";
import { anoCredenciamento } from "@/lib/credenciamento";
import { lerDadosBancarios } from "@/lib/dadosBancarios";
import { ESPECIES, nomeProprio, UFS, type CadastroExpositor, type ResumoCred } from "@/lib/credExpositores";
import { carregarResumo } from "@/lib/credExpositoresDb";
import { sql } from "@/lib/db";
import { cpfValido, soDigitos } from "@/lib/texto";

export type RespostaVerificar = { erro?: string; existe?: boolean; jaCredenciado?: boolean; dados?: CadastroExpositor; resumo?: ResumoCred };
export type EstadoExpositor = { erro?: string; campo?: string; n?: number };

const limpo = (s: string) => s.trim().replace(/\s+/g, " ");
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const MSG_EMAIL = "Este CPF já tem cadastro. Digite o mesmo e-mail do cadastro anterior ou procure a organização.";

type Linha = {
  id: string; nome: string; documento: string; email: string; telefone: string; endereco: string; cep: string;
  cidade: string; estado: string; fazenda: string | null; rebanho: string | null;
};

/** Confere o documento e o e-mail. Se já existe cadastro, o e-mail precisa ser o mesmo do cadastro (evita mexer no cadastro de outra pessoa). */
async function conferir(documentoBruto: string, emailBruto: string): Promise<{ erro: string } | { documento: string; tipo: "CPF"; email: string; cadastro: Linha | null }> {
  const documento = soDigitos(documentoBruto);
  const tipo = "CPF" as const;
  if (!cpfValido(documento)) return { erro: "CPF inválido. Confira os números." };
  const email = limpo(emailBruto).toLowerCase();
  if (!emailOk(email)) return { erro: "E-mail inválido." };
  const [cadastro] = await sql()<Linha[]>`
    select id, nome, documento, email, telefone, endereco, cep, cidade, estado, fazenda, rebanho
    from expositores_cadastro where documento = ${documento}`;
  if (cadastro && cadastro.email.toLowerCase() !== email) return { erro: MSG_EMAIL };
  if (!cadastro) {
    const [outro] = await sql()`select 1 from expositores_cadastro where lower(email) = ${email}`;
    if (outro) return { erro: "Este e-mail já está em outro cadastro. Use outro e-mail ou procure a organização." };
  }
  return { documento, tipo, email, cadastro: cadastro ?? null };
}

/** Passo 1: com o CPF e o e-mail, traz o cadastro já feito (se houver). */
export async function verificarExpositor(documento: string, email: string): Promise<RespostaVerificar> {
  const r = await conferir(documento, email);
  if ("erro" in r) return { erro: r.erro };
  if (!r.cadastro) return { existe: false };
  const ano = await anoCredenciamento();
  const [ja] = await sql()<{ id: string }[]>`select id from expositores_credenciamento where expositor_id = ${r.cadastro.id} and ano = ${ano}`;
  const resumo = ja ? await carregarResumo(ja.id) : null;
  const c = r.cadastro;
  return {
    existe: true,
    jaCredenciado: !!ja,
    resumo: resumo ?? undefined,
    dados: {
      nome: nomeProprio(c.nome), documento: c.documento, email: c.email, telefone: c.telefone, endereco: c.endereco, cep: c.cep,
      cidade: c.cidade, estado: c.estado, fazenda: c.fazenda ?? "", rebanho: c.rebanho ?? "",
    },
  };
}

type AnimalEntrada = { especie?: unknown; raca?: unknown; exposicao_id?: unknown };

/** Diz qual campo precisa ser corrigido, para a tela levar a pessoa até ele sem apagar o que ela digitou. */
function campoDoErro(erro: string): string | undefined {
  const t = erro.toLowerCase();
  const regras: [string, string][] = [
    ["proteção dos dados", "aceite"],
    ["terceiro: digite o nome", "terceiro_nome"], ["parentesco", "terceiro_parentesco"],
    ["tipo da chave pix", "pix_tipo"], ["chave pix", "pix_chave"], ["chave aleatória", "pix_chave"], ["pix", "pix_tipo"],
    ["agência", "agencia"], ["conta inválida", "conta"], ["banco", "banco"], ["conta bancária", "banco"],
    ["nome completo", "nome"], ["endereço", "endereco"], ["cep", "cep"], ["cidade", "cidade"], ["estado", "estado"], ["contato", "telefone"],
    ["espécie", "esp0"], ["raça", "raca0"], ["exposição", "expo0"], ["animal", "esp0"],
  ];
  return regras.find(([trecho]) => t.includes(trecho))?.[1];
}

/** Passo 2: salva o cadastro fixo, os dados bancários e os animais do ano. */
export async function salvarExpositor(prev: EstadoExpositor, form: FormData): Promise<EstadoExpositor> {
  const r = await salvarInterno(prev, form);
  return r.erro ? { erro: r.erro, campo: campoDoErro(r.erro), n: Date.now() } : r;
}

async function salvarInterno(_: EstadoExpositor, form: FormData): Promise<EstadoExpositor> {
  const get = (c: string) => String(form.get(c) ?? "");
  const r = await conferir(get("documento"), get("email"));
  if ("erro" in r) return { erro: r.erro };

  const nome = nomeProprio(limpo(get("nome"))).slice(0, 120);
  if (nome.split(" ").filter((p) => p.length > 1).length < 2) return { erro: "Digite o nome completo." };
  const endereco = limpo(get("endereco")).slice(0, 200);
  if (endereco.length < 5) return { erro: "Digite o endereço." };
  const cep = soDigitos(get("cep"));
  if (cep.length !== 8) return { erro: "CEP inválido. Digite os 8 números." };
  const cidade = limpo(get("cidade")).slice(0, 80);
  if (cidade.length < 2) return { erro: "Digite a cidade." };
  const estado = get("estado").toUpperCase();
  if (!(UFS as readonly string[]).includes(estado)) return { erro: "Escolha o estado." };
  const telefone = soDigitos(get("telefone"));
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Contato inválido. Digite o DDD e o número." };
  const fazenda = limpo(get("fazenda")).slice(0, 100) || null;
  const rebanho = limpo(get("rebanho")).slice(0, 100) || null;

  if (get("aceite") !== "sim") return { erro: "Marque \"Li, concordo e declaro\" no aviso de proteção dos dados." };

  const banco = lerDadosBancarios(get, true);
  if ("erro" in banco) return { erro: banco.erro };
  const b = banco.dados;
  if (b.conta_terceiro_nome) b.conta_terceiro_nome = nomeProprio(b.conta_terceiro_nome);

  const ano = await anoCredenciamento();
  const exposicoes = await sql()<{ id: string }[]>`
    select e.id from exposicoes e join ciclos c on c.id = e.ciclo_id where c.ano = ${ano}`;
  const idsExpo = new Set(exposicoes.map((e) => e.id));

  let entrada: AnimalEntrada[] = [];
  try { entrada = JSON.parse(get("animais")); } catch { /* cai na conferência abaixo */ }
  if (!Array.isArray(entrada) || entrada.length === 0) return { erro: "Informe pelo menos um animal que vai expor." };
  if (entrada.length > 40) return { erro: "Muitas linhas na lista. Junte as linhas da mesma raça." };
  const animais: { especie: string; raca: string; exposicao_id: string | null }[] = [];
  for (const a of entrada) {
    const especie = String(a.especie ?? "");
    if (!ESPECIES.some((e) => e.id === especie)) return { erro: "Escolha a espécie em todas as linhas de animais." };
    const raca = limpo(String(a.raca ?? "")).slice(0, 60);
    if (raca.length < 2) return { erro: "Digite a raça em todas as linhas de animais." };
    const exposicao = String(a.exposicao_id ?? "");
    if (idsExpo.size > 0 && !idsExpo.has(exposicao)) return { erro: "Escolha a exposição em todas as linhas de animais." };
    const expo = idsExpo.has(exposicao) ? exposicao : null;
    if (animais.some((x) => x.especie === especie && x.exposicao_id === expo && x.raca.toLowerCase() === raca.toLowerCase())) return { erro: `A raça ${raca} está repetida. Tire a linha repetida.` };
    animais.push({ especie, raca, exposicao_id: expo });
  }

  let credId = "";
  try {
    await sql().begin(async (tx) => {
      const [cad] = await tx<{ id: string }[]>`
        insert into expositores_cadastro (tipo_documento, documento, nome, endereco, cep, cidade, estado, fazenda, rebanho, email, telefone)
        values (${r.tipo}, ${r.documento}, ${nome}, ${endereco}, ${cep}, ${cidade}, ${estado}, ${fazenda}, ${rebanho}, ${r.email}, ${telefone})
        on conflict (documento) do update set
          nome = excluded.nome, endereco = excluded.endereco, cep = excluded.cep, cidade = excluded.cidade, estado = excluded.estado,
          fazenda = excluded.fazenda, rebanho = excluded.rebanho, telefone = excluded.telefone, atualizado_em = now()
        returning id`;
      const [cred] = await tx<{ id: string }[]>`
        insert into expositores_credenciamento (expositor_id, ano, banco, agencia, conta, pix_tipo, pix_chave, conta_terceiro_nome, conta_terceiro_parentesco)
        values (${cad.id}, ${ano}, ${b.banco}, ${b.agencia}, ${b.conta}, ${b.pix_tipo}, ${b.pix_chave}, ${b.conta_terceiro_nome}, ${b.conta_terceiro_parentesco})
        on conflict (expositor_id, ano) do update set
          banco = excluded.banco, agencia = excluded.agencia, conta = excluded.conta, pix_tipo = excluded.pix_tipo, pix_chave = excluded.pix_chave,
          conta_terceiro_nome = excluded.conta_terceiro_nome, conta_terceiro_parentesco = excluded.conta_terceiro_parentesco, atualizado_em = now()
        returning id`;
      credId = cred.id;
      await tx`delete from expositores_previsao where credenciamento_id = ${cred.id}`;
      for (const a of animais) {
        await tx`insert into expositores_previsao (credenciamento_id, exposicao_id, especie, raca)
                 values (${cred.id}, ${a.exposicao_id}, ${a.especie}, ${a.raca})`;
      }
    });
  } catch (e) {
    console.error(e);
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
  redirect(`/credenciamento-expositores?ok=${credId}`);
}
