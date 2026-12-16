-- Perfil "coordenador": vê tudo do credenciamento de expositores, sem alterar nada.
-- Rode uma vez no SQL Editor do Supabase.
set search_path to exposicao_cearense;

alter table administradores drop constraint if exists administradores_perfil_check;
alter table administradores
  add constraint administradores_perfil_check check (perfil in ('admin', 'operador', 'gestor', 'coordenador'));
