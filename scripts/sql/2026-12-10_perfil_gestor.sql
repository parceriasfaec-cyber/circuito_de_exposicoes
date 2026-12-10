-- Perfil "gestor": só leitura (relatórios, resultados das etapas, notas, rankings). Não altera nem exclui nada.
-- Rode ANTES de criar o usuário gestor.
alter table exposicao_cearense.administradores
  drop constraint if exists administradores_perfil_check;
alter table exposicao_cearense.administradores
  add constraint administradores_perfil_check check (perfil in ('admin', 'operador', 'gestor'));
