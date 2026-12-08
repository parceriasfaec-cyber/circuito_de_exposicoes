-- Perfil de acesso: "admin" (vê tudo) ou "operador" (só Expositores, Presença e Relatórios).
-- Rode ANTES de subir o código. Quem já existe continua admin.
alter table exposicao_cearense.administradores
  add column if not exists perfil text not null default 'admin';

alter table exposicao_cearense.administradores
  drop constraint if exists administradores_perfil_check;
alter table exposicao_cearense.administradores
  add constraint administradores_perfil_check check (perfil in ('admin', 'operador'));
