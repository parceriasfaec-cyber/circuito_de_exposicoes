import MedalhaPodio from "@/components/MedalhaPodio";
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
  // Critérios finais do desempate (vêm da v_ranking atualizada).
  peso?: number | null;
  media_p1?: number | null;
  media_p6?: number | null;
  media_p7?: number | null;
  media_p8?: number | null;
  media_p10?: number | null;
};

/** Ícones do cabeçalho na versão do painel. */
const ICONES = {
  posicao: <path d="M4 20v-8h4v8zM10 20V4h4v16zM16 20v-11h4v11z" />,
  exposicao: <path fillRule="evenodd" d="M12 2l9 6v13H3V8zm-5 9v8h10v-8zm1.8 1l3.2 2.7 3.2-2.7.9 1-2.8 2.4 2.8 2.4-.9 1-3.2-2.7-3.2 2.7-.9-1 2.8-2.4-2.8-2.4z" />,
  avaliacoes: <path fillRule="evenodd" d="M9 2h6v2h4v18H5V4h4zm1.5 15.5l6-6-1.6-1.6-4.4 4.4-1.9-1.9L7 14z" />,
  pontos: <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.5 5.7 21l1.5-7L2 9.3l7-.8z" />,
  media: <path d="M4 20v-6h4v6zM10 20v-10h4v10zM16 20V4h4v16z" />,
};

/** Tabela completa do ranking das etapas (Painel do Organizador e telão). `painel` = versão enfeitada para projetar. */
export default function TabelaRankingEtapas({ ranking, painel = false }: { ranking: Ranking[]; painel?: boolean }) {
  const cab = (icone: keyof typeof ICONES, texto: string) =>
    painel ? (
      <span className="rk-cab"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`rk-ic ${icone}`}>{ICONES[icone]}</svg>{texto}</span>
    ) : texto;
  // Exposições com a mesma média: mostra embaixo a pergunta que decidiu o desempate (a primeira entre 2, 5 e 9 com notas diferentes).
  const desempate = (r: Ranking): { pergunta: number; nota: number | null } | "total" | "peso" | "cedo" | null => {
    if (r.media_produtor === null) return null;
    const grupo = ranking.filter((x) => x.media_produtor === r.media_produtor);
    if (grupo.length < 2) return null;
    for (const [pergunta, campo] of [[2, "media_p2"], [5, "media_p5"], [9, "media_p9"], [3, "media_p3"], [4, "media_p4"]] as const) {
      if (new Set(grupo.map((x) => x[campo])).size > 1) return { pergunta, nota: r[campo] };
    }
    if (new Set(grupo.map((x) => x.peso)).size > 1 || new Set(grupo.map((x) => x.questionarios)).size > 1) return "peso";
    for (const [pergunta, campo] of [[1, "media_p1"], [6, "media_p6"], [7, "media_p7"], [8, "media_p8"], [10, "media_p10"]] as const) {
      if (new Set(grupo.map((x) => x[campo])).size > 1) return { pergunta, nota: r[campo] ?? null };
    }
    return new Set(grupo.map((x) => x.posicao)).size > 1 ? "cedo" : "total";
  };
  return (
    <>
    <div className="tabela">
      <table className="tabela-simples ranking-exposicoes">
        <thead>
          <tr>
            <th>{cab("posicao", "Posição")}</th><th>{cab("exposicao", "Exposição")}</th><th className="num">{cab("avaliacoes", "Avaliações")}</th>
            <th className="num">{cab("pontos", "Pontos")}</th><th className="num">{cab("media", "Média")}</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map((r) => {
            const medalha = r.media_produtor !== null && r.posicao <= 3 ? ["ouro", "prata", "bronze"][r.posicao - 1] : null;
            return (
              <tr key={r.nome} className={medalha ? `podio ${medalha}` : undefined}>
                <td className="posicao">
                  {painel ? (
                    medalha ? <MedalhaPodio lugar={r.posicao} louros /> : `${r.posicao}º`
                  ) : (
                    <>
                      {medalha ? <span className={`medalha ${medalha}`}>★</span> : <span className="medalha vazia" />}
                      {r.posicao}º
                    </>
                  )}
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
                        {d === "peso" ? "Desempate: peso das avaliações" : d === "cedo" ? "Desempate: critério final (1ª avaliação ou nome)" : d === "total" ? "Empate total: mesmas notas e mesmo peso" : <>Desempate: P{d.pergunta} ({formatarMedia(d.nota)})</>}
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
        No empate, vence a maior média na pergunta 2, depois na 5, na 9, na 3 e na 4; depois o maior peso das avaliações (quem participou de mais exposições no ciclo pesa mais: 1,0 até 1 exposição; 1 + nº de exposições ÷ 10 para quem tem mais) e o maior número de avaliações; depois a maior média nas perguntas 1, 6, 7, 8 e 10; por último, quem recebeu a primeira avaliação mais cedo e, se ainda assim empatar, a ordem alfabética do nome.
      </span>
    </p>
    </>
  );
}
