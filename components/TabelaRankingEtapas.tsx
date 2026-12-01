import { formatarMedia } from "@/lib/escala";
import { nomeCurto } from "@/lib/texto";

export type Ranking = {
  posicao: number;
  nome: string;
  questionarios: number;
  media: number | null;
  media_p2: number | null;
  media_p5: number | null;
  media_p9: number | null;
  media_p3: number | null;
  media_p4: number | null;
  pontos: number;
  media_produtor: number | null;
};

/** Tabela completa do ranking das etapas (Painel do Organizador e telão). */
export default function TabelaRankingEtapas({ ranking }: { ranking: Ranking[] }) {
  // Exposições com a mesma média: mostra embaixo a pergunta que decidiu o desempate (a primeira entre 2, 5 e 9 com notas diferentes).
  const desempate = (r: Ranking): { pergunta: number; nota: number | null } | "total" | "peso" | null => {
    if (r.media_produtor === null) return null;
    const grupo = ranking.filter((x) => x.media_produtor === r.media_produtor);
    if (grupo.length < 2) return null;
    for (const [pergunta, campo] of [[2, "media_p2"], [5, "media_p5"], [9, "media_p9"], [3, "media_p3"], [4, "media_p4"]] as const) {
      if (new Set(grupo.map((x) => x[campo])).size > 1) return { pergunta, nota: r[campo] };
    }
    return new Set(grupo.map((x) => x.posicao)).size > 1 ? "peso" : "total";
  };
  return (
    <>
    <div className="tabela">
      <table className="tabela-simples ranking-exposicoes">
        <thead>
          <tr><th>Posição</th><th>Exposição</th><th className="num">Avaliações</th><th className="num">Pontos</th><th className="num">Média</th></tr>
        </thead>
        <tbody>
          {ranking.map((r) => {
            const medalha = r.media_produtor !== null && r.posicao <= 3 ? ["ouro", "prata", "bronze"][r.posicao - 1] : null;
            return (
              <tr key={r.nome} className={medalha ? `podio ${medalha}` : undefined}>
                <td className="posicao">
                  {medalha ? <span className={`medalha ${medalha}`}>★</span> : <span className="medalha vazia" />}
                  {r.posicao}º
                </td>
                <td title={r.nome}><strong>{nomeCurto(r.nome)}</strong></td>
                <td className="num">{r.questionarios}</td>
                <td className="num pontos">{r.questionarios ? r.pontos.toLocaleString("pt-BR") : "—"}</td>
                <td className="num">
                  <strong className={medalha ? `media-pill ${medalha}` : undefined}>{formatarMedia(r.media_produtor)}</strong>
                  {(() => {
                    const d = desempate(r);
                    if (!d) return null;
                    return (
                      <div className="desempate-linha">
                        {d === "peso" ? "Desempate: peso das avaliações" : d === "total" ? "Empate total: mesmas notas e mesmo peso" : <>Desempate: P{d.pergunta} ({formatarMedia(d.nota)})</>}
                      </div>
                    );
                  })()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    <p className="ranking-nota">
      <span className="ranking-nota-i" aria-hidden="true">i</span>
      <span>
        <strong>Pontos</strong> = soma das notas. <strong>Média</strong> = pontos ÷ expositores que avaliaram (de 10 a 50).
        No empate, vence a maior média na pergunta 2, depois na 5, na 9, na 3 e na 4; depois o maior peso das avaliações (quem participou de mais exposições no ciclo pesa mais: 1,0 até 1 exposição; 1 + nº de exposições ÷ 10 para quem tem mais).
      </span>
    </p>
    </>
  );
}
