import { nomeProprio, type ResumoCred } from "@/lib/credExpositores";
import { sql } from "@/lib/db";

/** Busca o que foi enviado em um credenciamento (sem dados bancários, só se existem). */
export async function carregarResumo(credId: string): Promise<ResumoCred | null> {
  if (!/^[0-9a-f-]{36}$/i.test(credId)) return null;
  const db = sql();
  const [c] = await db<{ ano: number; nome: string; documento: string; banco: string | null; pix_tipo: string | null; enviado_em: string }[]>`
    select c.ano, e.nome, e.documento, c.banco, c.pix_tipo,
           to_char(c.atualizado_em at time zone 'America/Fortaleza', 'DD/MM/YYYY HH24:MI') enviado_em
    from expositores_credenciamento c join expositores_cadastro e on e.id = c.expositor_id where c.id = ${credId}`;
  if (!c) return null;
  const animais = await db<{ especie: string; raca: string; exposicao_id: string | null; exposicao: string | null }[]>`
    select p.especie, p.raca, p.exposicao_id, x.nome exposicao
    from expositores_previsao p left join exposicoes x on x.id = p.exposicao_id
    where p.credenciamento_id = ${credId} order by p.especie, p.raca`;
  return { protocolo: `${c.ano}-${credId.slice(0, 8).toUpperCase()}`, ano: c.ano, nome: nomeProprio(c.nome), cpfFinal: c.documento.slice(-2), banco: !!c.banco, pix: !!c.pix_tipo && c.pix_tipo !== "NENHUMA", enviadoEm: c.enviado_em, animais };
}
