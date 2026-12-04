-- Apaga SOMENTE os votos dos municípios.
-- Fica: avaliações, produtores, participações, presenças, perguntas, exposições, ciclos.
-- Rode no Supabase (SQL Editor), projeto "Parcerias".
begin;
set search_path to exposicao_cearense;
delete from votos_cidades;
commit;
