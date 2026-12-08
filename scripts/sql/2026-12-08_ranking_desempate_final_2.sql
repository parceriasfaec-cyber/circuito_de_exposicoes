-- (2ª versão, com o critério final por nome. Pode rodar mesmo que a 1ª já tenha sido rodada.)
-- Ranking das etapas SEM empate: depois de tudo que já existia (média, perguntas 2, 5, 9, 3 e 4, peso das avaliações
-- e número de avaliações), desempata pela maior nota nas perguntas 1, 6, 7, 8 e 10 (nessa ordem) e, por último,
-- pela exposição cuja primeira avaliação foi enviada mais cedo e, se ainda assim empatar (ex.: a mesma pessoa avaliou as duas
-- de uma vez), pela ordem alfabética do nome. Assim nunca sobra empate.
-- Rode uma vez no Supabase (SQL Editor), projeto "Parcerias". Não apaga nada: só recria a view v_ranking.
-- As colunas que já existiam continuam na mesma ordem; as novas ficam no fim.
create or replace view exposicao_cearense.v_ranking as
WITH notas AS (
         SELECT q.exposicao_id,
            sum(r.nota) AS pontos,
            avg(r.nota) FILTER (WHERE q.ordem = 2) AS p2,
            avg(r.nota) FILTER (WHERE q.ordem = 5) AS p5,
            avg(r.nota) FILTER (WHERE q.ordem = 9) AS p9,
            avg(r.nota) FILTER (WHERE q.ordem = 3) AS p3,
            avg(r.nota) FILTER (WHERE q.ordem = 4) AS p4,
            avg(r.nota) FILTER (WHERE q.ordem = 1) AS p1,
            avg(r.nota) FILTER (WHERE q.ordem = 6) AS p6,
            avg(r.nota) FILTER (WHERE q.ordem = 7) AS p7,
            avg(r.nota) FILTER (WHERE q.ordem = 8) AS p8,
            avg(r.nota) FILTER (WHERE q.ordem = 10) AS p10
           FROM exposicao_cearense.respostas r
             JOIN exposicao_cearense.perguntas q ON q.id = r.pergunta_id
          GROUP BY q.exposicao_id
        ), exp_n AS (
         SELECT pa.produtor_id,
            e.ciclo_id,
            count(*)::integer AS n
           FROM exposicao_cearense.participacoes pa
             JOIN exposicao_cearense.exposicoes e ON e.id = pa.exposicao_id
          GROUP BY pa.produtor_id, e.ciclo_id
        ), pesos AS (
         SELECT a.exposicao_id,
            sum(
                CASE
                    WHEN COALESCE(x.n, 0) <= 1 THEN 1.0
                    ELSE 1::numeric + x.n::numeric / 10.0
                END) AS peso_total
           FROM exposicao_cearense.avaliacoes a
             JOIN exposicao_cearense.exposicoes e ON e.id = a.exposicao_id
             LEFT JOIN exp_n x ON x.produtor_id = a.produtor_id AND x.ciclo_id = e.ciclo_id
          GROUP BY a.exposicao_id
        ), base AS (
         SELECT e.ciclo_id,
            e.id AS exposicao_id,
            e.nome,
            count(a.produtor_id) AS questionarios,
            avg(a.media) AS media_exata,
            min(a.enviada_em) AS primeira_avaliacao
           FROM exposicao_cearense.exposicoes e
             LEFT JOIN exposicao_cearense.avaliacoes a ON a.exposicao_id = e.id
          GROUP BY e.ciclo_id, e.id, e.nome
        )
 SELECT b.ciclo_id,
    b.exposicao_id,
    b.nome,
    b.questionarios,
    round(b.media_exata, 2) AS media,
    round(n.p2, 2) AS media_p2,
    round(n.p5, 2) AS media_p5,
    round(n.p9, 2) AS media_p9,
    rank() OVER (PARTITION BY b.ciclo_id ORDER BY (n.pontos::numeric / NULLIF(b.questionarios, 0)::numeric) DESC NULLS LAST, n.p2 DESC NULLS LAST, n.p5 DESC NULLS LAST, n.p9 DESC NULLS LAST, n.p3 DESC NULLS LAST, n.p4 DESC NULLS LAST, (COALESCE(w.peso_total, 0::numeric)) DESC, b.questionarios DESC,
        n.p1 DESC NULLS LAST, n.p6 DESC NULLS LAST, n.p7 DESC NULLS LAST, n.p8 DESC NULLS LAST, n.p10 DESC NULLS LAST, b.primeira_avaliacao ASC NULLS LAST,
        CASE WHEN b.questionarios > 0 THEN b.nome END ASC NULLS LAST) AS posicao,
    COALESCE(n.pontos, 0::bigint) AS pontos,
    round(n.pontos::numeric / NULLIF(b.questionarios, 0)::numeric, 2) AS media_produtor,
    round(n.p3, 2) AS media_p3,
    round(n.p4, 2) AS media_p4,
    -- novas colunas (só no fim): usadas na tela para dizer qual critério decidiu o desempate
    round(COALESCE(w.peso_total, 0::numeric), 2) AS peso,
    round(n.p1, 2) AS media_p1,
    round(n.p6, 2) AS media_p6,
    round(n.p7, 2) AS media_p7,
    round(n.p8, 2) AS media_p8,
    round(n.p10, 2) AS media_p10,
    b.primeira_avaliacao
   FROM base b
     LEFT JOIN notas n ON n.exposicao_id = b.exposicao_id
     LEFT JOIN pesos w ON w.exposicao_id = b.exposicao_id;
