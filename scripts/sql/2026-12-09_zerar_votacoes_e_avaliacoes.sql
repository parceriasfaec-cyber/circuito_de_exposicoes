-- ATENÇÃO: este script APAGA de verdade e não tem como desfazer.
-- Apaga: avaliações (e respostas), votos da 1ª rodada e a segunda rodada inteira.
-- Não apaga: expositores, credenciamentos, municípios, perguntas, presenças, pagamento e configuração da votação.
-- Rode no Supabase SQL Editor. Primeiro a PARTE 1 (só conta), depois a PARTE 2 (apaga), depois a PARTE 1 de novo (tudo deve dar 0).

-- PARTE 1: conferir (não apaga nada)
set search_path = exposicao_cearense, public;
select
  (select count(*) from avaliacoes) avaliacoes,
  (select count(*) from respostas) respostas,
  (select count(*) from votos_cidades) votos_1a_rodada,
  (select count(*) from votos_rodada2) votos_2a_rodada,
  (select count(*) from rodada2_municipios) municipios_2a_rodada,
  (select count(*) from rodada2) rodada2;

-- PARTE 2: apagar (rode só quando tiver certeza)
set search_path = exposicao_cearense, public;
begin;
delete from votos_rodada2;
delete from rodada2_municipios;
delete from rodada2;
delete from votos_cidades;
delete from respostas;
delete from avaliacoes;
commit;
