-- Raças sugeridas no credenciamento dos expositores (tiradas do ranking final de 2026).
-- Rode depois do 2026-12-15_credenciamento_expositores.sql. Pode rodar mais de uma vez: não duplica.
set search_path to exposicao_cearense;

insert into expositores_racas (especie, nome) values
  ('BOVINO', 'Gir Leiteiro'),
  ('BOVINO', 'Girolando'),
  ('BOVINO', 'Guzerá Leiteiro'),
  ('BOVINO', 'Jersey'),
  ('BOVINO', 'Nelore'),
  ('BOVINO', 'Nelore Pelagens'),
  ('BOVINO', 'Pardo Suíço'),
  ('BOVINO', 'Senepol'),
  ('BOVINO', 'Sindi'),
  ('CAPRINO', 'Alpina'),
  ('CAPRINO', 'Alpina Americana'),
  ('CAPRINO', 'Anglonubiana'),
  ('CAPRINO', 'Bhuj'),
  ('CAPRINO', 'Boer'),
  ('CAPRINO', 'Canindé'),
  ('CAPRINO', 'Kalahari'),
  ('CAPRINO', 'Mambrina'),
  ('CAPRINO', 'Moxotó'),
  ('CAPRINO', 'Saanen'),
  ('CAPRINO', 'Toggenburg'),
  ('OVINO', 'Bergamácia'),
  ('OVINO', 'Cariri'),
  ('OVINO', 'Dorper'),
  ('OVINO', 'Morada Nova'),
  ('OVINO', 'Rabo Largo'),
  ('OVINO', 'Santa Inês'),
  ('OVINO', 'Soinga'),
  ('OVINO', 'Somalis'),
  ('OVINO', 'White Dorper'),
  ('EQUINO', 'Mangalarga Marchador')
on conflict (especie, nome) do nothing;
