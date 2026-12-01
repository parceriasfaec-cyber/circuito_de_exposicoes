-- Representante: quando o expositor não vem, outra pessoa comparece com procuração.
-- Rode uma vez no SQL Editor do Supabase (não apaga nada).
set search_path to exposicao_cearense;

alter table presencas add column if not exists representante_nome text;
alter table presencas add column if not exists representante_empresa text;
alter table presencas add column if not exists representante_cpf text;

-- A procuração (PDF ou foto) fica numa tabela à parte para não pesar a lista de presença.
create table if not exists presencas_procuracao (
  ciclo_id uuid not null,
  produtor_id uuid not null,
  nome_arquivo text not null,
  tipo text not null,
  dados bytea not null,
  enviado_em timestamptz not null default now(),
  primary key (ciclo_id, produtor_id),
  foreign key (ciclo_id, produtor_id) references presencas (ciclo_id, produtor_id) on delete cascade
);
alter table presencas_procuracao enable row level security;
