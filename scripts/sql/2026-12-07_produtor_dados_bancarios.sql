-- Dados para pagamento do expositor (preenchidos por ele em /dados-pagamento ou pelo organizador no cadastro).
alter table exposicao_cearense.produtores
  add column if not exists banco text,
  add column if not exists agencia text,
  add column if not exists conta text,
  add column if not exists pix_tipo text,
  add column if not exists pix_chave text,
  add column if not exists dados_bancarios_em timestamptz;
