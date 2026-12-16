"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { ehAdmin } from "@/lib/sessao";
import { temVinculo } from "@/lib/vinculoExpositor";

/** Exclui o credenciamento do ano, se não houver vínculo. O cadastro só sai se não tiver outro ano. */
export async function excluirCredenciado(form: FormData) {
  if (!(await ehAdmin())) redirect("/admin");
  const id = String(form.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await sql().begin(async (tx) => {
    const [apagado] = await tx<{ expositor_id: string }[]>`
      delete from expositores_credenciamento c using expositores_cadastro x
      where c.id = ${id} and x.id = c.expositor_id and not ${temVinculo()}
      returning c.expositor_id`;
    if (!apagado) return;
    await tx`delete from expositores_cadastro where id = ${apagado.expositor_id}
             and not exists (select 1 from expositores_credenciamento where expositor_id = ${apagado.expositor_id})`;
  });
  revalidatePath("/admin/expositores-credenciados");
}
