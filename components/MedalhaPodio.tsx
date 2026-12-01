import type { CSSProperties } from "react";

/** Medalha redonda do pódio; a do 1º lugar ganha os louros (ou todas, com `louros`). */
export default function MedalhaPodio({ lugar, louros = lugar === 1 }: { lugar: number; louros?: boolean }) {
  // folhas em arco do lado esquerdo; o direito é o espelho
  const folhas = [118, 142, 166, 190, 214, 238].map((g) => {
    const a = (g * Math.PI) / 180;
    return { x: +(80 + 62 * Math.cos(a)).toFixed(1), y: +(62 + 56 * Math.sin(a)).toFixed(1), giro: g };
  });
  const lado = (
    <g>
      <path d="M52 112 C26 98 14 66 28 28" fill="none" style={{ stroke: "var(--folha-haste, #c9930a)" }} strokeWidth="3" strokeLinecap="round" />
      {folhas.map((f) => (
        <g key={f.giro} transform={`translate(${f.x} ${f.y}) rotate(${f.giro})`}>
          <ellipse cx="6" cy="-3" rx="5" ry="11" transform="rotate(38 6 -3)" style={{ fill: "var(--folha-1, #d9a514)" }} />
          <ellipse cx="-6" cy="-3" rx="4.5" ry="10" transform="rotate(-28 -6 -3)" style={{ fill: "var(--folha-2, #eec23c)" }} />
        </g>
      ))}
    </g>
  );
  return (
    <span className={`pd-medalha m${lugar}`}>
      {louros && (
        <svg viewBox="0 0 160 124" className="pd-louros" aria-hidden="true">
          {lado}
          <g transform="translate(160 0) scale(-1 1)">{lado}</g>
        </svg>
      )}
      <b>{lugar}º</b>
    </span>
  );
}

/** Nomes compridos: o CSS diminui a letra para nenhuma palavra partir e o nome caber em poucas linhas. */
export const letrasDoNome = (nome: string) => ({ "--l": Math.max(8, Math.ceil(nome.length / 2) + 1, ...nome.split(/\s+/).map((p) => p.length)) }) as CSSProperties;
