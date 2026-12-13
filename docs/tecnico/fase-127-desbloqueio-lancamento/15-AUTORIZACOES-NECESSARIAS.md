# 15 — Autorizações necessárias

Lista numerada e consolidada — nenhuma ação abaixo foi executada nesta fase.

1. **127-A1 — Rotação de credencial Neon** (`03-PLANO-ROTACAO.md`). Pré-requisito de tudo mais.
2. **127-A2 — Backup real de produção** (`04-BACKUP-PRODUCAO.md`). Depende de 1.
3. **127-A3 — Restauração de verificação** com o backup real (`05-RESTAURACAO-ISOLADA.md`). Depende de 2.
4. **Commit e push em `main`** — pré-requisito do deploy, não incluído nas 5 autorizações operacionais do briefing, mas exige a mesma aprovação explícita de qualquer alteração em produção.
5. **127-A4 — Migrations em produção** (`06-MIGRATIONS-PENDENTES.md`). Ocorre automaticamente dentro do deploy (item 6), não é uma ação isolada.
6. **127-A5 — Publicação em produção (deploy)** (`07-PLANO-DEPLOY.md`). Depende de 1, 2, 3 e 4.
7. **127-B1 — Escolha do provedor de billing** (`11-BILLING.md`). Decisão comercial, não bloqueia o lançamento no modelo atual.
8. **127-B2 — Escopo de módulos do lançamento** (`12-MODULOS-COMERCIAIS.md`). Decisão comercial, proposta já objetiva apresentada.
9. **Preços e limites finais dos planos** (`09-PLANOS-E-PRECOS.md`). Decisão comercial.
10. **Execução de `prisma/seed-demo.ts`** contra um ambiente real, quando desejado (`13-IMOBILIARIA-DEMO.md`). Não bloqueia nada — pode ocorrer a qualquer momento após autorização.

## Nenhuma solicitação repetida

Esta lista consolida tudo em um único ponto — nenhuma autorização foi solicitada mais de uma vez em documentos diferentes desta fase.
