-- Impede dois expositores com o mesmo e-mail. Rode uma vez no SQL Editor do Supabase.
create unique index if not exists expositores_cadastro_email_uk on exposicao_cearense.expositores_cadastro (lower(email));
