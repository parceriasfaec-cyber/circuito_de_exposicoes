-- ATENÇÃO: este script APAGA de verdade (avaliações e votações) e TROCA o ID de TODOS os expositores.
-- Não tem como desfazer o que for apagado. Os IDs antigos ficam guardados na tabela produtores_codigo_antigo.
--
-- Apaga: avaliações (e respostas), votos da 1ª rodada e a segunda rodada inteira.
-- Troca: o ID (5 números) de todos os expositores, sem repetir nenhum ID antigo.
-- Não apaga: expositores, credenciamentos, municípios, perguntas, presenças, pagamento e configuração da votação.
--
-- Depois de rodar: os cartões de ID já impressos NÃO valem mais. É preciso gerar e imprimir os cartões de novo.
-- Rode no Supabase SQL Editor: PARTE 1 (só conta), depois PARTE 2 (apaga e troca), depois PARTE 3 (conferir).

-- PARTE 1: conferir antes (não apaga nada)
set search_path = exposicao_cearense, public;
select
  (select count(*) from avaliacoes) avaliacoes,
  (select count(*) from respostas) respostas,
  (select count(*) from votos_cidades) votos_1a_rodada,
  (select count(*) from votos_rodada2) votos_2a_rodada,
  (select count(*) from rodada2_municipios) municipios_2a_rodada,
  (select count(*) from rodada2) rodada2,
  (select count(*) from produtores) expositores;

-- PARTE 2: apagar e trocar os IDs (rode só quando tiver certeza)
set search_path = exposicao_cearense, public;
begin;

-- 2.1 zerar avaliações e votações
delete from votos_rodada2;
delete from rodada2_municipios;
delete from rodada2;
delete from votos_cidades;
delete from respostas;
delete from avaliacoes;

-- 2.2 guardar os IDs antigos (só quem tem acesso ao banco enxerga esta tabela)
create table if not exists produtores_codigo_antigo (
  produtor_id text not null,
  nome text,
  codigo_antigo text not null,
  trocado_em timestamptz not null default now()
);
insert into produtores_codigo_antigo (produtor_id, nome, codigo_antigo)
select id::text, nome, codigo from produtores;

-- 2.3 novo ID para cada expositor, um por vez, sem repetir nenhum ID atual nem antigo
do $$
declare
  r record;
  c text;
begin
  for r in select id from exposicao_cearense.produtores order by random() loop
    loop
      c := (10000 + floor(random() * 90000))::int::text;
      exit when not exists (select 1 from exposicao_cearense.produtores where codigo = c)
            and not exists (select 1 from exposicao_cearense.produtores_codigo_antigo where codigo_antigo = c);
    end loop;
    update exposicao_cearense.produtores set codigo = c where id = r.id;
  end loop;
end $$;

commit;

-- PARTE 3: conferir depois (avaliação/votação deve dar 0; ninguém pode ficar com o ID antigo)
set search_path = exposicao_cearense, public;
select
  (select count(*) from avaliacoes) avaliacoes,
  (select count(*) from respostas) respostas,
  (select count(*) from votos_cidades) votos_1a_rodada,
  (select count(*) from votos_rodada2) votos_2a_rodada,
  (select count(*) from produtores p join produtores_codigo_antigo a on a.produtor_id = p.id::text and a.codigo_antigo = p.codigo) ainda_com_id_antigo,
  (select count(*) from produtores) expositores,
  (select count(distinct codigo) from produtores) ids_diferentes;
