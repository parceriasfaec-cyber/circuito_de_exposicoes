/** Linha mínima do ranking das etapas para explicar o desempate. */
export type LinhaDesempate = {
  posicao: number;
  questionarios: number;
  media_produtor: number | null;
  media_p1?: number | null; media_p2?: number | null; media_p3?: number | null; media_p4?: number | null; media_p5?: number | null;
  media_p6?: number | null; media_p7?: number | null; media_p8?: number | null; media_p9?: number | null; media_p10?: number | null;
  peso?: number | null;
};

export type Desempate = { pergunta: number; nota: number | null } | "peso" | "cedo" | "total" | null;

/** Ordem dos critérios por pergunta antes do peso e depois dele (a mesma da v_ranking no banco). */
const ANTES_DO_PESO = [[2, "media_p2"], [5, "media_p5"], [9, "media_p9"], [3, "media_p3"], [4, "media_p4"]] as const;
const DEPOIS_DO_PESO = [[1, "media_p1"], [6, "media_p6"], [7, "media_p7"], [8, "media_p8"], [10, "media_p10"]] as const;

/**
 * Explica o desempate de uma etapa que tem a mesma média de outras: mostra o critério que a separou da vizinha do lado
 * (a de cima no grupo; a primeira do grupo compara com a de baixo). Assim, num empate de 3, cada uma mostra o que a decidiu.
 * `ranking` vem na ordem do ranking (posição, nome).
 */
export function desempate<T extends LinhaDesempate>(r: T, ranking: T[]): Desempate {
  if (r.media_produtor === null) return null;
  const grupo = ranking.filter((x) => x.media_produtor === r.media_produtor);
  if (grupo.length < 2) return null;
  const i = grupo.indexOf(r);
  const viz = i > 0 ? grupo[i - 1] : grupo[1];

  for (const [pergunta, campo] of ANTES_DO_PESO) {
    if (r[campo] !== viz[campo]) return { pergunta, nota: r[campo] ?? null };
  }
  if (r.peso !== viz.peso || r.questionarios !== viz.questionarios) return "peso";
  for (const [pergunta, campo] of DEPOIS_DO_PESO) {
    if (r[campo] !== viz[campo]) return { pergunta, nota: r[campo] ?? null };
  }
  return r.posicao !== viz.posicao ? "cedo" : "total";
}
