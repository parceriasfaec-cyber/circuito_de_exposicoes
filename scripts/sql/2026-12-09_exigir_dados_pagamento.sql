-- Chave "Dados bancários obrigatórios na entrada" (Painel de Votação). Padrão: obrigatório (sim).
-- Só ADICIONA uma coluna; pode rodar mais de uma vez sem problema.
alter table exposicao_cearense.votacao add column if not exists exigir_dados_pagamento boolean not null default true;
