-- Apaga SÓ os dados bancários de teste do expositor de ID 99536.
-- Não mexe no nome, CPF, telefone, exposições, presença nem avaliações.
update exposicao_cearense.produtores
set banco = null, agencia = null, conta = null,
    pix_tipo = null, pix_chave = null, dados_bancarios_em = null
where codigo = '99536';
