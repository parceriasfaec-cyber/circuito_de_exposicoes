-- Apaga SOMENTE as avaliações das exposições (notas e médias).
-- Fica: produtores, participações, presenças, votos dos municípios, perguntas, exposições, ciclos.
-- Rode no Supabase (SQL Editor), projeto "Parcerias".
begin;
set search_path to exposicao_cearense;
delete from respostas;
delete from avaliacoes;
commit;
