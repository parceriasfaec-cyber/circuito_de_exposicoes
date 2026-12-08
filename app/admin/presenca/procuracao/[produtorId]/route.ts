import { sql } from "@/lib/db";
import { ehEquipe } from "@/lib/sessao";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

/** Abre a procuração anexada (só para o organizador logado). */
export async function GET(req: Request, { params }: { params: Promise<{ produtorId: string }> }) {
  if (!(await ehEquipe())) return new Response("Entre no painel do organizador.", { status: 401 });
  const { produtorId } = await params;
  const ciclo = new URL(req.url).searchParams.get("ciclo") ?? "";
  if (!UUID.test(produtorId) || !UUID.test(ciclo)) return new Response("Não encontrado.", { status: 404 });
  const [p] = await sql()<{ nome_arquivo: string; tipo: string; dados: Buffer }[]>`
    select nome_arquivo, tipo, dados from presencas_procuracao where ciclo_id = ${ciclo} and produtor_id = ${produtorId}`;
  if (!p) return new Response("Procuração não anexada.", { status: 404 });
  return new Response(new Uint8Array(p.dados), {
    headers: {
      "Content-Type": p.tipo,
      "Content-Disposition": `inline; filename="${encodeURIComponent(p.nome_arquivo)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
