import type { CSSProperties } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import AtualizarSozinho from "@/components/AtualizarSozinho";
import Icone from "@/components/Icone";
import TabelaRankingCidades from "@/components/TabelaRankingCidades";
import { anoCredenciamento, resultadoCidades } from "@/lib/credenciamento";
import { ehAdmin, ehLeitura } from "@/lib/sessao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ranking completo dos Municípios · Circuito Cearense de Exposição" };

/** Só a tabela do ranking dos municípios, grande, para projetar (atualiza sozinha). */
export default async function RankingCidadesCompleto() {
  if (!(await ehLeitura())) redirect("/admin");
  const ano = await anoCredenciamento();
  const { ranking } = await resultadoCidades(ano);

  return (
    <main className="rk-completo" style={{ "--n": Math.max(ranking.length, 8) } as CSSProperties}>
      <AtualizarSozinho segundos={20} />
      <section className="bloco">
        <h1 className="bloco-titulo">
          <Icone nome="trofeu" tamanho={26} />
          <span>Ranking dos Municípios do Circuito Cearense de Exposição {ano}</span>
          <Link href="/ranking" className="rk-voltar">‹ pódio</Link>
        </h1>
        <TabelaRankingCidades ranking={ranking} />
      </section>
    </main>
  );
}
