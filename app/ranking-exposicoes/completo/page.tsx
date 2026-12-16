import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import AtualizarSozinho from "@/components/AtualizarSozinho";
import Icone from "@/components/Icone";
import TabelaRankingEtapas, { type Ranking } from "@/components/TabelaRankingEtapas";
import { cicloEscolhido } from "@/lib/ciclo";
import { cacheCurto, sql, tentar } from "@/lib/db";
import { ehAdmin, ehLeitura } from "@/lib/sessao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ranking completo das Etapas · Circuito Cearense de Exposição" };

/** Só a tabela do ranking das etapas, grande, para projetar (atualiza sozinha). */
export default async function RankingCompleto({ searchParams }: { searchParams: Promise<{ ciclo?: string }> }) {
  const { ciclo: cicloPedido } = await searchParams;
  if (!(await ehLeitura())) redirect("/admin");
  const { ciclo } = await cicloEscolhido(cicloPedido);
  const cid = ciclo?.id ?? "00000000-0000-0000-0000-000000000000";
  const ranking = await cacheCurto(`rx-tab:${cid}`, 8000, () => tentar(() => sql()<Ranking[]>`
    select posicao::int, nome, questionarios::int, media::float, media_p2::float, media_p5::float, media_p9::float, media_p3::float, media_p4::float, pontos::int, media_produtor::float,
    peso::float, media_p1::float, media_p6::float, media_p7::float, media_p8::float, media_p10::float
    from v_ranking where ciclo_id = ${cid} order by posicao, nome`));

  return (
    <main className="rk-completo" style={{ "--n": Math.max(ranking?.length ?? 0, 8) } as CSSProperties}>
      <AtualizarSozinho segundos={20} />
      <section className="bloco">
        <h1 className="bloco-titulo">
          <Icone nome="trofeu" tamanho={26} />
          <span>Ranking das Avaliações das Etapas do Circuito Cearense de Exposição {ciclo?.ano ?? ""}</span>
          <Link href={ciclo ? `/ranking-exposicoes?ciclo=${ciclo.id}` : "/ranking-exposicoes"} className="rk-voltar">‹ pódio</Link>
        </h1>
        <TabelaRankingEtapas ranking={ranking} painel />
      </section>
    </main>
  );
}
