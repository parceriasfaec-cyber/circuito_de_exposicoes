import MedalhaPodio from "@/components/MedalhaPodio";
import { ICONES } from "@/components/TabelaRankingEtapas";
import type { CidadeRanking } from "@/lib/credenciamento";

const pts = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Tabela completa do ranking dos municípios, no mesmo padrão da tabela das etapas. */
export default function TabelaRankingCidades({ ranking }: { ranking: CidadeRanking[] }) {
  const cab = (icone: keyof typeof ICONES, texto: string) => (
    <span className="rk-cab"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`rk-ic ${icone}`}>{ICONES[icone]}</svg>{texto}</span>
  );
  return (
    <>
    <div className="tabela">
      <table className="tabela-simples ranking-exposicoes">
        <thead>
          <tr>
            <th>{cab("posicao", "Posição")}</th><th>{cab("exposicao", "Município")}</th>
            <th className="num">{cab("avaliacoes", "Votos")}</th><th className="num">{cab("pontos", "Pontos")}</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map((r) => {
            const medalha = r.votos > 0 && r.posicao <= 3 ? ["ouro", "prata", "bronze"][r.posicao - 1] : null;
            const mesmosVotos = r.votos > 0 && ranking.some((x) => x !== r && x.votos === r.votos);
            const empateTotal = r.votos > 0 && ranking.some((x) => x !== r && x.posicao === r.posicao);
            return (
              <tr key={r.credenciamento_id} className={medalha ? `podio ${medalha}` : undefined}>
                <td className="posicao">{medalha ? <MedalhaPodio lugar={r.posicao} louros /> : `${r.posicao}º`}</td>
                <td><strong>{r.municipio}</strong></td>
                <td className="num">{r.votos}</td>
                <td className="num">
                  <strong className={medalha ? `media-pill ${medalha}` : undefined}>{r.votos > 0 ? pts(r.pontos) : "—"}</strong>
                  {empateTotal ? (
                    <div className="desempate-linha">Empate total: mesmos votos e pontos</div>
                  ) : mesmosVotos ? (
                    <div className="desempate-linha">Desempate: pontos</div>
                  ) : null}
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
        <strong>Votos</strong> = quantos expositores votaram no município. <strong>Pontos</strong> = soma do peso de cada voto (de 1,0 a 1,9, conforme as exposições do expositor no ano anterior).
        Com os mesmos votos, fica na frente quem soma mais pontos. Persistindo o empate, a organização decide.
      </span>
    </p>
    </>
  );
}
