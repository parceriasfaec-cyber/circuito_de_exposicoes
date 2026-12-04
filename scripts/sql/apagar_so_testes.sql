-- Apaga SOMENTE os dados de teste: expositores e municípios cujo nome começa com "TESTE ".
-- Rodar no Supabase > SQL Editor. Os dados verdadeiros ficam.

-- PASSO 1: conferir o que será apagado (selecione só este bloco e rode).
select 'expositor' as tipo, nome from exposicao_cearense.produtores where nome ilike 'teste %'
union all
select 'município credenciado', m.nome || ' (' || c.instituicao || ')'
  from exposicao_cearense.credenciamentos c
  join exposicao_cearense.municipios m on m.codigo = c.municipio_codigo
 where c.instituicao ilike 'teste %';

-- PASSO 2: apagar (se a lista acima estiver certa, selecione daqui até o commit e rode).
begin;
set local search_path to exposicao_cearense;

-- Para se algum expositor VERDADEIRO votou em município de teste: nada é apagado.
do $$
begin
  if exists (select 1 from votos_cidades v
               join credenciamentos c on c.id = v.credenciamento_id
               join produtores p on p.id = v.produtor_id
              where c.instituicao ilike 'teste %' and p.nome not ilike 'teste %') then
    raise exception 'Um expositor verdadeiro votou em municipio de TESTE. Nada foi apagado.';
  end if;
end $$;

delete from votos_cidades where produtor_id in (select id from produtores where nome ilike 'teste %');
delete from respostas     where produtor_id in (select id from produtores where nome ilike 'teste %');
delete from avaliacoes    where produtor_id in (select id from produtores where nome ilike 'teste %');
delete from presencas     where produtor_id in (select id from produtores where nome ilike 'teste %');
delete from participacoes where produtor_id in (select id from produtores where nome ilike 'teste %');
delete from produtores    where nome ilike 'teste %';
delete from credenciamentos where instituicao ilike 'teste %';
commit;
