-- Votação dos municípios: o expositor escolhe de 1 a 2 municípios (antes eram exatamente 2).
-- Rode uma vez no SQL Editor do Supabase. Não apaga nem altera votos já feitos.
set search_path to exposicao_cearense;

create or replace function votar_cidades(p_produtor uuid, p_ano smallint, p_ids uuid[])
returns void language plpgsql set search_path to 'exposicao_cearense', 'pg_temp' as $function$
declare
  v_qtd int := coalesce(array_length(p_ids, 1), 0);
begin
  if not coalesce((select cidades_aberta from votacao where id = 1), false) then
    raise exception 'A votação das cidades está fechada';
  end if;
  if v_qtd not between 1 and 2 or (select count(distinct x) from unnest(p_ids) x) <> v_qtd then
    raise exception 'Escolha 1 ou 2 cidades diferentes';
  end if;
  if (select count(*) from credenciamentos where ano = p_ano and apresentou and id = any(p_ids)) <> v_qtd then
    raise exception 'Cidade inválida';
  end if;
  perform pg_advisory_xact_lock(hashtext('votos_cidades|' || p_produtor::text));
  if exists (select 1 from votos_cidades where produtor_id = p_produtor and ano = p_ano) then
    raise exception 'Produtor já votou' using errcode = 'unique_violation';
  end if;
  insert into votos_cidades (produtor_id, credenciamento_id, ano)
  select p_produtor, x, p_ano from unnest(p_ids) x;
end;
$function$;
