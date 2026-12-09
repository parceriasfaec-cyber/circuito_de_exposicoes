import { sql, tentar } from "./db";

export type EstadoRodada2 = { ano: number; aberta: boolean };

/**
 * Estado da segunda rodada. Se o SQL da segunda rodada ainda não foi rodado (ou der qualquer erro), devolve null:
 * o resto do sistema não depende disso e continua funcionando como sempre.
 */
export async function lerRodada2(): Promise<EstadoRodada2 | null> {
  try {
    const [r] = await tentar(() => sql()<EstadoRodada2[]>`select ano::int ano, aberta from exposicao_cearense.rodada2 where id = 1`);
    return r ?? null;
  } catch {
    return null;
  }
}

export type MunicipioRodada2 = { id: string; municipio: string; instituicao: string };

export async function municipiosRodada2(): Promise<MunicipioRodada2[]> {
  try {
    return await sql()<MunicipioRodada2[]>`
      select c.id, m.nome municipio, c.instituicao
      from exposicao_cearense.rodada2_municipios rm
      join exposicao_cearense.credenciamentos c on c.id = rm.credenciamento_id
      join exposicao_cearense.municipios m on m.codigo = c.municipio_codigo
      order by m.nome`;
  } catch {
    return [];
  }
}

/** O expositor votou na primeira rodada (votação dos municípios do ano)? */
export async function votouNaPrimeira(produtorId: string, ano: number): Promise<boolean> {
  const [{ n }] = await sql()<{ n: number }[]>`
    select count(*)::int n from exposicao_cearense.votos_cidades where produtor_id = ${produtorId} and ano = ${ano}`;
  return n > 0;
}

/** Em quem o expositor votou na segunda rodada (null se ainda não votou). */
export async function votoDaSegunda(produtorId: string, ano: number): Promise<string | null> {
  const [v] = await sql()<{ municipio: string }[]>`
    select m.nome municipio from exposicao_cearense.votos_rodada2 v
    join exposicao_cearense.credenciamentos c on c.id = v.credenciamento_id
    join exposicao_cearense.municipios m on m.codigo = c.municipio_codigo
    where v.produtor_id = ${produtorId} and v.ano = ${ano}`;
  return v?.municipio ?? null;
}

export type LinhaRodada2 = { credenciamento_id: string; municipio: string; votos: number; pontos: string; posicao: number };

export async function resultadoRodada2(): Promise<LinhaRodada2[]> {
  try {
    return await sql()<LinhaRodada2[]>`
      select credenciamento_id, municipio, votos::int votos, pontos::text pontos, posicao::int posicao
      from exposicao_cearense.v_ranking_rodada2 order by posicao, municipio`;
  } catch {
    return [];
  }
}
