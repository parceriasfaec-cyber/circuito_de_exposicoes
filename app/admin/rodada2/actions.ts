"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { anoCredenciamento } from "@/lib/credenciamento";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";

const UUID = /^[0-9a-f-]{36}$/i;
const volta = (q: string) => redirect(`/admin/rodada2?${q}`);

async function exigirAdmin() {
  if (!(await ehAdmin())) redirect("/admin");
}

/** Marca os municípios que disputam e abre a segunda rodada (1 voto por expositor que votou na primeira rodada). */
export async function abrirRodada2(form: FormData) {
  await exigirAdmin();
  const ids = [...new Set(form.getAll("cidade").map(String))].filter((x) => UUID.test(x));
  if (ids.length < 2) volta("erro=" + encodeURIComponent("Marque pelo menos 2 municípios para a segunda rodada."));
  const ano = await anoCredenciamento();
  const db = sql();
  try {
    await db.begin(async (tx) => {
      const [{ votos }] = await tx<{ votos: number }[]>`select count(*)::int votos from votos_rodada2`;
      const [atual] = await tx<{ aberta: boolean }[]>`select aberta from rodada2 where id = 1`;
      const mudou = await tx<{ n: number }[]>`
        select count(*)::int n from (
          (select credenciamento_id from rodada2_municipios except select unnest(${ids}::uuid[]))
          union all
          (select unnest(${ids}::uuid[]) except select credenciamento_id from rodada2_municipios)) x`;
      if (votos > 0 && mudou[0].n > 0) throw new Error("JA_TEM_VOTOS");
      const validos = await tx<{ id: string }[]>`select id from credenciamentos where ano = ${ano} and apresentou and id = any(${ids}::uuid[])`;
      if (validos.length !== ids.length) throw new Error("INVALIDO");
      if (!atual) {
        await tx`insert into rodada2 (id, ano, aberta, aberta_em) values (1, ${ano}, true, now())`;
      } else {
        await tx`update rodada2 set ano = ${ano}, aberta = true, aberta_em = now(), fechada_em = null where id = 1`;
      }
      await tx`delete from rodada2_municipios`;
      await tx`insert into rodada2_municipios (credenciamento_id) select unnest(${ids}::uuid[])`;
    });
  } catch (e) {
    const m = (e as Error).message;
    if (m === "JA_TEM_VOTOS") volta("erro=" + encodeURIComponent("Já há votos na segunda rodada: não dá para trocar os municípios. Feche e apague a segunda rodada para recomeçar."));
    if (m === "INVALIDO") volta("erro=" + encodeURIComponent("Algum município marcado não está entre os que apresentaram."));
    console.error(e);
    volta("erro=" + encodeURIComponent("Não foi possível abrir a segunda rodada. Confira se o SQL da segunda rodada foi rodado no Supabase."));
  }
  revalidatePath("/admin/rodada2");
  volta("ok=aberta");
}

export async function fecharRodada2() {
  await exigirAdmin();
  await sql()`update rodada2 set aberta = false, fechada_em = now() where id = 1 and aberta`;
  revalidatePath("/admin/rodada2");
  volta("ok=fechada");
}

/** Recomeça: só com a segunda rodada fechada; apaga os votos e os municípios marcados da segunda rodada. */
export async function apagarRodada2() {
  await exigirAdmin();
  const [r] = await sql()<{ aberta: boolean }[]>`select aberta from rodada2 where id = 1`;
  if (r?.aberta) volta("erro=" + encodeURIComponent("Feche a segunda rodada antes de apagar."));
  await sql().begin(async (tx) => {
    await tx`delete from votos_rodada2`;
    await tx`delete from rodada2_municipios`;
    await tx`delete from rodada2`;
  });
  revalidatePath("/admin/rodada2");
  volta("ok=apagada");
}
