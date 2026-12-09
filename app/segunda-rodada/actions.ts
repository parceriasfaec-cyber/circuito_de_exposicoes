"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { lerRodada2, votouNaPrimeira } from "@/lib/rodada2";
import { encerrarSessaoRodada2, iniciarSessaoRodada2, produtorDaRodada2, segredoConfigurado } from "@/lib/sessao";
import { soDigitos } from "@/lib/texto";

export type EstadoRodada = { erro?: string };

// Mesmo limite do ID da votação: erros por IP numa janela (o salão todo usa o mesmo Wi-Fi).
const MAX_ERROS = 40;
const JANELA_MIN = 15;
const UUID = /^[0-9a-f-]{36}$/i;

/** Entrada na segunda rodada: o mesmo ID de 5 números; só entra quem votou na primeira rodada. */
export async function entrarRodada2(_: EstadoRodada, form: FormData): Promise<EstadoRodada> {
  const r = await lerRodada2();
  if (!r?.aberta) return { erro: "A segunda rodada não está liberada agora." };
  if (!segredoConfigurado()) return { erro: "O sistema ainda está sendo configurado. Procure a organização." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "desconhecido";
  const db = sql();
  const [{ erros }] = await db<{ erros: number }[]>`
    select count(*)::int erros from tentativas_codigo where ip = ${ip} and quando > now() - make_interval(mins => ${JANELA_MIN})`;
  if (erros >= MAX_ERROS) return { erro: `Muitas tentativas com ID errado. Espere ${JANELA_MIN} minutos e tente de novo.` };

  const codigo = soDigitos(String(form.get("id_expositor") ?? ""));
  if (codigo.length !== 5) return { erro: "Digite o seu ID, com 5 números." };
  const [p] = await db<{ id: string }[]>`select id from produtores where codigo = ${codigo}`;
  if (!p) {
    await db`insert into tentativas_codigo (ip) values (${ip})`;
    return { erro: "ID não encontrado. Confira os 5 números ou procure a organização." };
  }
  if (!(await votouNaPrimeira(p.id, r.ano))) return { erro: "A segunda rodada é só para quem votou na primeira rodada." };

  await iniciarSessaoRodada2(p.id);
  redirect("/segunda-rodada");
}

export async function sairRodada2() {
  await encerrarSessaoRodada2();
  redirect("/segunda-rodada");
}

/** Registra o voto único da segunda rodada. As regras de verdade estão na função votar_rodada2 do banco. */
export async function votarRodada2(_: EstadoRodada, form: FormData): Promise<EstadoRodada> {
  const produtorId = await produtorDaRodada2();
  if (!produtorId) redirect("/segunda-rodada");
  const cred = String(form.get("cidade") ?? "");
  if (!UUID.test(cred)) return { erro: "Escolha 1 município." };
  try {
    await sql()`select exposicao_cearense.votar_rodada2(${produtorId}::uuid, ${cred}::uuid)`;
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "23505") redirect("/segunda-rodada?ja=1");
    if (err.message?.includes("fechada")) return { erro: "A segunda rodada foi encerrada." };
    if (err.message?.includes("votou na primeira")) return { erro: "A segunda rodada é só para quem votou na primeira rodada." };
    if (err.message?.includes("fora da segunda")) return { erro: "Esse município não está na segunda rodada. Escolha outro." };
    console.error(e);
    return { erro: "Não foi possível salvar o voto. Nada foi gravado. Tente de novo." };
  }
  redirect("/segunda-rodada?ok=1");
}
