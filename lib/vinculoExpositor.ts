import { sql } from "@/lib/db";

/** Verdadeiro quando o CPF do credenciado (x) já tem presença, avaliação ou voto no ano do credenciamento (c). */
export const temVinculo = () => sql()`exists (
  select 1 from produtores p
  where regexp_replace(coalesce(p.documento, ''), '[^0-9]', '', 'g') = x.documento
    and (exists (select 1 from presencas pr join ciclos ci on ci.id = pr.ciclo_id where pr.produtor_id = p.id and ci.ano = c.ano)
      or exists (select 1 from avaliacoes a join exposicoes e on e.id = a.exposicao_id join ciclos ci on ci.id = e.ciclo_id where a.produtor_id = p.id and ci.ano = c.ano)
      or exists (select 1 from votos_cidades v where v.produtor_id = p.id and v.ano = c.ano)))`;
