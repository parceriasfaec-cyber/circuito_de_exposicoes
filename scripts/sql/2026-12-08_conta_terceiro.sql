-- Conta bancária de terceiro: quando a conta não é do próprio expositor, guarda o nome completo do titular e o grau de parentesco.
-- Se conta_terceiro_nome estiver vazio, a conta é do próprio expositor.
alter table exposicao_cearense.produtores
  add column if not exists conta_terceiro_nome text,
  add column if not exists conta_terceiro_parentesco text;
