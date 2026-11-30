/** Duração máxima de cada período sugerido, em dias corridos (contando o primeiro e o último). */
export const MAX_DIAS_PERIODO = 8;

/** Último dia permitido para um período que começa em `inicio` (AAAA-MM-DD). */
export function fimMaximo(inicio: string): string {
  const d = new Date(`${inicio}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + MAX_DIAS_PERIODO - 1);
  return d.toISOString().slice(0, 10);
}

export const dataBr = (iso: string) => iso.split("-").reverse().join("/");
