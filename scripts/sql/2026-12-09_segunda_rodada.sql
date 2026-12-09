-- Segunda rodada da votação dos municípios (desempate). Só ADICIONA tabelas, uma função e uma view novas.
-- Não altera nenhuma tabela, view ou função que já existe. Pode rodar mais de uma vez sem problema.
set search_path = exposicao_cearense, public;

-- Estado da segunda rodada (uma linha só)
create table if not exists rodada2 (
  id smallint primary key default 1 check (id = 1),
  ano smallint not null,
  aberta boolean not null default false,
  aberta_em timestamptz,
  fechada_em timestamptz
);

-- Municípios que disputam a segunda rodada (marcados pela organização)
create table if not exists rodada2_municipios (
  credenciamento_id uuid primary key references credenciamentos(id) on delete cascade
);

-- Votos da segunda rodada: 1 voto por expositor (ID), separados dos votos da primeira rodada
create table if not exists votos_rodada2 (
  produtor_id uuid not null references produtores(id) on delete cascade,
  credenciamento_id uuid not null references credenciamentos(id) on delete cascade,
  ano smallint not null,
  votado_em timestamptz not null default now(),
  primary key (produtor_id, ano)
);
create index if not exists votos_rodada2_cred_ix on votos_rodada2 (credenciamento_id);

alter table rodada2 enable row level security;
alter table rodada2_municipios enable row level security;
alter table votos_rodada2 enable row level security;

-- Registra o voto: só com a rodada aberta, só em município marcado, só quem votou na primeira rodada, uma vez só.
create or replace function votar_rodada2(p_produtor uuid, p_cred uuid) returns void
language plpgsql set search_path = exposicao_cearense, pg_temp as $$
declare v_ano smallint;
begin
  select ano into v_ano from rodada2 where id = 1 and aberta;
  if v_ano is null then raise exception 'A segunda rodada está fechada'; end if;
  if not exists (select 1 from rodada2_municipios where credenciamento_id = p_cred) then
    raise exception 'Município fora da segunda rodada';
  end if;
  if not exists (select 1 from votos_cidades where produtor_id = p_produtor and ano = v_ano) then
    raise exception 'Só vota quem votou na primeira rodada';
  end if;
  perform pg_advisory_xact_lock(hashtext('votos_rodada2|' || p_produtor::text));
  if exists (select 1 from votos_rodada2 where produtor_id = p_produtor and ano = v_ano) then
    raise exception 'Produtor já votou' using errcode = 'unique_violation';
  end if;
  insert into votos_rodada2 (produtor_id, credenciamento_id, ano) values (p_produtor, p_cred, v_ano);
end; $$;
revoke execute on function votar_rodada2(uuid, uuid) from public, anon, authenticated;

-- Resultado da segunda rodada (votos e, se empatar de novo, a pontuação com o mesmo peso da primeira rodada)
create or replace view v_ranking_rodada2 as
with exp_por_produtor as (
  select pa.produtor_id, ci.ano + 1 as ano_voto, count(*)::integer as n
  from participacoes pa join exposicoes e on e.id = pa.exposicao_id join ciclos ci on ci.id = e.ciclo_id
  group by pa.produtor_id, ci.ano
), votos as (
  select v.credenciamento_id, v.produtor_id,
         case when coalesce(x.n, 0) <= 1 then 1.0 else 1::numeric + x.n::numeric / 10.0 end as peso
  from votos_rodada2 v
  left join exp_por_produtor x on x.produtor_id = v.produtor_id and x.ano_voto = v.ano
)
select r.ano, c.id as credenciamento_id, m.nome as municipio, c.instituicao,
       count(vt.produtor_id) as votos,
       coalesce(sum(vt.peso), 0)::numeric(10,1) as pontos,
       rank() over (order by count(vt.produtor_id) desc, coalesce(sum(vt.peso), 0) desc) as posicao
from rodada2 r
join rodada2_municipios rm on true
join credenciamentos c on c.id = rm.credenciamento_id
join municipios m on m.codigo = c.municipio_codigo
left join votos vt on vt.credenciamento_id = c.id
group by r.ano, c.id, m.nome, c.instituicao;
revoke all on v_ranking_rodada2 from anon, authenticated;
