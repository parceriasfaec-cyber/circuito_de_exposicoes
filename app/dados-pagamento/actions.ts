"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { estaPresente, sql } from "@/lib/db";
import { lerDadosBancarios } from "@/lib/dadosBancarios";
import { cnpjValido, cpfValido, soDigitos } from "@/lib/texto";

export type EstadoPagamento = { erro?: string };

const SEM_PRESENCA = "Para preencher os dados, a sua presença precisa estar marcada no evento. Procure a organização.";

// Mesmo limite do ID da votação: erros por IP numa janela, para ninguém ficar chutando IDs.
const MAX_ERROS = 40;
const JANELA_MIN = 15;
const NAO_CONFERE = "ID e CPF não conferem. Confira os números ou procure a organização.";

export async function salvarDadosPagamento(_: EstadoPagamento, form: FormData): Promise<EstadoPagamento> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
  const db = sql();
  const [{ erros }] = await db<{ erros: number }[]>`
    select count(*)::int erros from tentativas_codigo
    where ip = ${ip} and quando > now() - make_interval(mins => ${JANELA_MIN})`;
  if (erros >= MAX_ERROS) return { erro: `Muitas tentativas erradas. Espere ${JANELA_MIN} minutos e tente de novo.` };

  const codigo = soDigitos(String(form.get("id_expositor") ?? ""));
  const cpf = soDigitos(String(form.get("cpf") ?? ""));
  if (codigo.length !== 5) return { erro: "Digite o seu ID, com 5 números." };
  if (!(cpf.length === 11 ? cpfValido(cpf) : cpf.length === 14 && cnpjValido(cpf))) return { erro: "CPF inválido. Confira os números." };

  const telefone = soDigitos(String(form.get("telefone") ?? "")) || null;
  if (telefone && (telefone.length < 10 || telefone.length > 11)) return { erro: "Contato inválido. Digite o DDD e o número." };

  const lido = lerDadosBancarios((c) => String(form.get(c) ?? ""), true);
  if ("erro" in lido) return lido;
  const d = lido.dados;

  const [p] = await db<{ id: string; nome: string; documento: string | null }[]>`
    select id, nome, documento from produtores where codigo = ${codigo}`;
  // Com documento já cadastrado, o CPF digitado precisa ser o mesmo (é a "senha" para mexer nos dados de pagamento).
  if (!p || (p.documento && soDigitos(p.documento) !== cpf)) {
    await db`insert into tentativas_codigo (ip) values (${ip})`;
    return { erro: NAO_CONFERE };
  }

  if (!(await estaPresente(p.id))) return { erro: SEM_PRESENCA };

  await db`
    update produtores set banco = ${d.banco}, agencia = ${d.agencia}, conta = ${d.conta}, pix_tipo = ${d.pix_tipo}, pix_chave = ${d.pix_chave},
           conta_terceiro_nome = ${d.conta_terceiro_nome}, conta_terceiro_parentesco = ${d.conta_terceiro_parentesco},
           dados_bancarios_em = now(),
           telefone = coalesce(${telefone}, telefone),
           tipo_documento = coalesce(tipo_documento, ${cpf.length === 11 ? "CPF" : "CNPJ"}),
           documento = coalesce(documento, ${cpf})
    where id = ${p.id}`;
  redirect(`/dados-pagamento?ok=${encodeURIComponent(p.nome.split(" ")[0])}`);
}

/** Ao digitar o ID, traz o CPF/CNPJ já cadastrado (se houver) para o expositor só conferir. */
export async function buscarDocumento(codigo: string): Promise<{ nome?: string; documento?: string; telefone?: string; semPresenca?: boolean }> {
  const c = soDigitos(codigo);
  if (c.length !== 5) return {};
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
  const db = sql();
  const [{ erros }] = await db<{ erros: number }[]>`
    select count(*)::int erros from tentativas_codigo
    where ip = ${ip} and quando > now() - make_interval(mins => ${JANELA_MIN})`;
  if (erros >= MAX_ERROS) return {};
  const [p] = await db<{ id: string; nome: string; documento: string | null; telefone: string | null }[]>`select id, nome, documento, telefone from produtores where codigo = ${c}`;
  if (!p) {
    await db`insert into tentativas_codigo (ip) values (${ip})`;
    return {};
  }
  // Sem presença marcada não mostra CPF nem contato: só avisa.
  if (!(await estaPresente(p.id))) return { nome: p.nome.split(" ")[0], semPresenca: true };
  const d = soDigitos(p.documento ?? "");
  return { nome: p.nome.split(" ")[0], documento: d.length === 11 || d.length === 14 ? d : undefined, telefone: p.telefone ?? undefined };
}
