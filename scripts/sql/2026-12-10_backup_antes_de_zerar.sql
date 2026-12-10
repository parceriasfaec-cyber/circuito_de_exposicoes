-- BACKUP antes de zerar e trocar os IDs. NÃO apaga nem altera nada: só cria cópias novas.
-- Rode no Supabase SQL Editor ANTES do script 2026-12-10_zerar_tudo_e_novos_ids.sql.
-- As cópias ficam no mesmo banco, com o prefixo bkp_20261210_ e com acesso bloqueado pela API (RLS ligado, sem política).
set search_path = exposicao_cearense, public;

create table bkp_20261210_avaliacoes as table avaliacoes;
create table bkp_20261210_respostas as table respostas;
create table bkp_20261210_votos_cidades as table votos_cidades;
create table bkp_20261210_votos_rodada2 as table votos_rodada2;
create table bkp_20261210_rodada2_municipios as table rodada2_municipios;
create table bkp_20261210_rodada2 as table rodada2;
create table bkp_20261210_produtores as table produtores;   -- inclui os IDs (codigo) atuais
create table bkp_20261210_presencas as table presencas;

alter table bkp_20261210_avaliacoes enable row level security;
alter table bkp_20261210_respostas enable row level security;
alter table bkp_20261210_votos_cidades enable row level security;
alter table bkp_20261210_votos_rodada2 enable row level security;
alter table bkp_20261210_rodada2_municipios enable row level security;
alter table bkp_20261210_rodada2 enable row level security;
alter table bkp_20261210_produtores enable row level security;
alter table bkp_20261210_presencas enable row level security;

-- Conferir: cada cópia tem que ter o mesmo número de linhas do original (a coluna "ok" deve ser true em todas)
select 'avaliacoes' tabela, (select count(*) from avaliacoes) original, (select count(*) from bkp_20261210_avaliacoes) copia, (select count(*) from avaliacoes) = (select count(*) from bkp_20261210_avaliacoes) ok
union all select 'respostas', (select count(*) from respostas), (select count(*) from bkp_20261210_respostas), (select count(*) from respostas) = (select count(*) from bkp_20261210_respostas)
union all select 'votos_cidades', (select count(*) from votos_cidades), (select count(*) from bkp_20261210_votos_cidades), (select count(*) from votos_cidades) = (select count(*) from bkp_20261210_votos_cidades)
union all select 'votos_rodada2', (select count(*) from votos_rodada2), (select count(*) from bkp_20261210_votos_rodada2), (select count(*) from votos_rodada2) = (select count(*) from bkp_20261210_votos_rodada2)
union all select 'rodada2_municipios', (select count(*) from rodada2_municipios), (select count(*) from bkp_20261210_rodada2_municipios), (select count(*) from rodada2_municipios) = (select count(*) from bkp_20261210_rodada2_municipios)
union all select 'rodada2', (select count(*) from rodada2), (select count(*) from bkp_20261210_rodada2), (select count(*) from rodada2) = (select count(*) from bkp_20261210_rodada2)
union all select 'produtores', (select count(*) from produtores), (select count(*) from bkp_20261210_produtores), (select count(*) from produtores) = (select count(*) from bkp_20261210_produtores)
union all select 'presencas', (select count(*) from presencas), (select count(*) from bkp_20261210_presencas), (select count(*) from presencas) = (select count(*) from bkp_20261210_presencas);
