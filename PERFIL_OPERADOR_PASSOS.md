# Perfil operador — o que foi feito e o que falta (07/12/2026)

## O que foi feito
- Novo perfil de usuário: `operador` (a equipe do evento). O `admin` continua vendo tudo.
- Operador vê só: Expositores, Presença no evento e Relatórios. Ao entrar, cai em Presença.
- Operador pode: marcar/desmarcar presença (um por um), registrar representante, cadastrar expositor novo, editar expositor, baixar Excel.
- Só o admin: excluir expositor, juntar cadastros, ver avaliação detalhada, "Desmarcar todos", e todo o resto do painel.
- Supabase (projeto Parcerias): coluna `perfil` criada em exposicao_cearense.administradores e usuário `operador` criado (senha de teste: exposicaoce2026 — trocar antes de entregar à equipe).
- Tabela de Presença ficou mais compacta para não cortar os botões em telas menores.

## 18 arquivos (17 alterados + 1 novo)
app/admin/MenuLateral.tsx, cadastros-actions.ts, layout.tsx, page.tsx,
presenca/MarcarPresenca.tsx, presenca/actions.ts, presenca/page.tsx, presenca/procuracao/[produtorId]/route.ts,
produtores/[id]/FormProdutor.tsx, produtores/[id]/page.tsx, produtores/excel/route.ts, produtores/page.tsx,
relatorios/excel/route.ts, relatorios/page.tsx, app/globals.css, lib/sessao.ts, scripts/criar-admin.mjs
NOVO: scripts/sql/2026-12-08_perfil_operador.sql

## O que falta fazer (no computador do trabalho)
```bash
cd /c/Exposicao/circuito_de_exposicoes
git status
git add app lib scripts
git commit -m "Perfil operador: Expositores, Presença e Relatórios"
git push origin main
```
- O push pede credencial do GitHub: usar login pelo navegador ou token (Settings > Developer settings > Tokens classic > repo).
- Preencher o .env.local (DATABASE_URL e SESSION_SECRET). Esse arquivo não sobe pelo Git.
- Trocar a senha do operador:
```bash
npm run criar-admin -- operador NOVA_SENHA "Operador" --perfil=operador
```
- Testar em janela anônima: http://localhost:3000/admin com usuário operador.
