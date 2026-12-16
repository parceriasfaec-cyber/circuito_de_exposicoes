-- Credenciamento dos expositores (cadastro fixo + dados de cada ano).
-- Rode uma vez no SQL Editor do Supabase. Só CRIA tabelas novas: não altera nem apaga nada de 2026.
set search_path to exposicao_cearense;

-- 1) Cadastro fixo: uma linha por CPF/CNPJ, vale para todos os anos.
create table if not exists expositores_cadastro (
  id uuid primary key default gen_random_uuid(),
  tipo_documento text not null check (tipo_documento in ('CPF', 'CNPJ')),
  documento text not null,            -- só dígitos
  nome text not null,
  endereco text not null,
  cep text not null,
  cidade text not null,
  estado text not null,
  fazenda text,                       -- opcional
  rebanho text,                       -- opcional
  email text not null,
  telefone text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint expositores_cadastro_documento_uk unique (documento)
);

-- 2) Credenciamento do ano: dados bancários (renovam todo ano). Um por expositor e por ano.
create table if not exists expositores_credenciamento (
  id uuid primary key default gen_random_uuid(),
  expositor_id uuid not null references expositores_cadastro (id) on delete cascade,
  ano int not null,
  banco text not null,
  agencia text not null,
  conta text not null,
  pix_tipo text,
  pix_chave text,
  conta_terceiro_nome text,
  conta_terceiro_parentesco text,
  enviado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint expositores_credenciamento_ano_uk unique (expositor_id, ano)
);

-- 3) Previsão do que o expositor pretende levar no ano: espécie, raça e a exposição (a quantidade não é pedida ainda).
--    Os animais de verdade (um por um) e a inscrição entram numa etapa seguinte, ligados ao cadastro do expositor.
create table if not exists expositores_previsao (
  id uuid primary key default gen_random_uuid(),
  credenciamento_id uuid not null references expositores_credenciamento (id) on delete cascade,
  exposicao_id uuid references exposicoes (id) on delete set null,
  especie text not null check (especie in ('BOVINO', 'OVINO', 'CAPRINO', 'EQUINO')),
  raca text not null
);
create index if not exists expositores_previsao_cred_idx on expositores_previsao (credenciamento_id);

-- 4) Lista de raças por espécie (sugestões no formulário; o expositor também pode digitar outra).
create table if not exists expositores_racas (
  id uuid primary key default gen_random_uuid(),
  especie text not null check (especie in ('BOVINO', 'OVINO', 'CAPRINO', 'EQUINO')),
  nome text not null,
  constraint expositores_racas_uk unique (especie, nome)
);

alter table expositores_cadastro enable row level security;
alter table expositores_credenciamento enable row level security;
alter table expositores_previsao enable row level security;
alter table expositores_racas enable row level security;

-- As raças você manda numa tabela e eu preencho aqui. Exemplo de como fica:
-- insert into expositores_racas (especie, nome) values ('BOVINO', 'Nelore'), ('OVINO', 'Santa Inês') on conflict do nothing;
