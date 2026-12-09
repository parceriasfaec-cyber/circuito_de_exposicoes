"use client";

import { useEffect, useState } from "react";
import Icone from "@/components/Icone";
import MedalhaPodio, { letrasDoNome } from "@/components/MedalhaPodio";
import RankingCidades from "@/components/RankingCidades";
import { useAtualizar } from "@/components/useAtualizar";
import type { CidadeRanking } from "@/lib/credenciamento";

const pts = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const votosTxt = (n: number) => `${n} ${n === 1 ? "voto" : "votos"}`;

function Medidor({ pct }: { pct: number }) {
  const r = 80, comp = Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return (
    <svg viewBox="0 0 200 116" className="tp-medidor" role="img" aria-label={`${pct.toFixed(1)}% votaram`}>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#e1e6df" strokeWidth="24" strokeLinecap="round" />
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#1d5e2c" strokeWidth="24" strokeLinecap="round" strokeDasharray={`${(comp * p) / 100} ${comp}`} />
      <text x="100" y="94" textAnchor="middle" className="tp-medidor-num">{pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</text>
    </svg>
  );
}

/** Resultado da segunda rodada no telão, no mesmo visual do ranking dos municípios (pódio + monitoramento). */
export default function PodioSegundaRodada({
  ano, aberta, ranking, votaram, podem,
}: { ano: number; aberta: boolean; ranking: CidadeRanking[]; votaram: number; podem: number }) {
  const { atualizar, pendente } = useAtualizar(10, true);
  const [hora, setHora] = useState("");
  const [manual, setManual] = useState(false);
  useEffect(() => {
    if (!pendente) setManual(false);
    if (!pendente) setHora(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  }, [pendente]);

  const comVoto = ranking.filter((r) => r.votos > 0);
  const podio = comVoto.slice(0, 3);
  const ordem = podio.length === 3 ? [podio[1], podio[0], podio[2]] : podio.length === 2 ? [podio[1], podio[0]] : podio;
  const pct = podem > 0 ? (votaram / podem) * 100 : 0;
  const primeiros = ranking.filter((r) => r.posicao === 1);
  const mensagem = comVoto.length === 0 ? null : primeiros.length > 1 ? "Empate: a organização decide." : !aberta ? `Resultado final: ${primeiros[0].municipio}` : null;

  return (
    <div className="tp">
      <button type="button" className={`atu-btn${pendente && manual ? " girando" : ""}`} onClick={() => { setManual(true); atualizar(); }} title="Atualizar agora" aria-label="Atualizar agora">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
        {hora && <span>{hora}</span>}
      </button>
      <h1 className="tx-geral"><span className="tx-geral-texto">Segunda rodada: desempate entre os municípios</span><span className="tx-geral-ano">{ano}</span></h1>
      <section className="tp-card">
        <h2 className="tp-titulo pd-cab">
          <span className="pd-pill">
            <span className="tp-ic"><Icone nome="trofeu" tamanho={22} /></span>
            Ranking da segunda rodada
          </span>
        </h2>
        {!aberta && <p className="tp-aviso">A segunda rodada está encerrada. Os números são os registrados.</p>}

        <div className={`pd n${ordem.length}`}>
          {ordem.length === 0 && <p className="tp-vazio">Ainda não há votos.</p>}
          {ordem.map((r) => {
            const lugar = Math.min(3, r.posicao);
            const empatada = ranking.filter((x) => x.posicao === r.posicao).length > 1;
            return (
              <div key={r.credenciamento_id} className={`pd-item lugar-${lugar}`}>
                <MedalhaPodio lugar={lugar} />
                <span className="pd-bloco">
                  <strong className="pd-nome" style={letrasDoNome(r.municipio)}>{r.municipio}</strong>
                  <span className="pd-traco" />
                  <span className="pd-dado forte"><Icone nome="urna" tamanho={22} />{votosTxt(r.votos)}</span>
                  <span className="pd-dado menor">{pts(r.pontos)} pontos</span>
                  {empatada && <span className="tx-chip" style={{ alignSelf: "center", marginTop: 6 }}>Empate</span>}
                </span>
                <span className="pd-base" />
              </div>
            );
          })}
        </div>

        {ranking.length > podio.length && (
          <div style={{ marginTop: 18 }}>
            <RankingCidades ranking={ranking.filter((r) => !podio.includes(r))} vagas={null} />
          </div>
        )}
        {mensagem && <p style={{ fontSize: "1.6rem", fontWeight: 800, textAlign: "center", marginTop: 18 }}>{mensagem}</p>}
      </section>

      <aside className="tp-card tp-lado">
        <h2 className="tp-titulo pd-cab">
          <span className="pd-pill">
            <span className="tp-ic"><Icone nome="usuarios" tamanho={22} /></span>
            Monitoramento de participação
          </span>
        </h2>
        <div className="tp-kpis">
          <div><Icone nome="checkCirculo" tamanho={20} /><strong>{votaram}</strong><small>Expositores que votaram</small></div>
          <div><Icone nome="usuarios" tamanho={20} /><strong>{podem}</strong><small>Podem votar</small></div>
        </div>
        <div className="tp-quorum">
          <Medidor pct={pct} />
          <span>Quórum da segunda rodada</span>
        </div>
      </aside>

      <p className="tx-nota">
        <strong>Como é o desempate:</strong> cada expositor que votou na primeira rodada escolhe 1 município. Vence quem tiver mais votos; se empatar, fica na frente quem soma mais pontos (cada voto vale de 1,0 a 1,9 conforme as exposições do expositor). Persistindo o empate, a organização decide.
      </p>
    </div>
  );
}
