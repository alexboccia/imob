# Fase 150.1 — Homologação em produção

## 1. Deploy

- Commit `0c81a4f` (`feat(platform): Fase 150.1 — refinamento visual e correção de fuso na Central Financeira`), push para `main`.
- CI (GitHub Actions) run `52573686862`: **success** (verificação + 2 shards E2E), confirmado via `gh run view --json status,conclusion`.
- Um run anterior (`52571158582`, do commit de documentação `fa81d26`) foi cancelado automaticamente pelo GitHub Actions quando este push chegou — comportamento normal de concorrência por branch, não uma falha real (confirmado lendo o log: `The operation was canceled`, não um erro de teste).
- DigitalOcean App Platform: deploy automático confirmado — `https://demo.syntaks.com.br/platform/cobranca?tab=visao-geral` responde 200 logo após o push, consistente com os deploys anteriores desta sessão.

## 2. Smoke test HTTP (confirmado)

| Rota | Status |
|---|---|
| `https://www.syntaks.com.br/` | 200 |
| `https://demo.syntaks.com.br/` | 200 |
| `https://demo.syntaks.com.br/api/health` | 200 |
| `https://demo.syntaks.com.br/platform/cobranca?tab=visao-geral` | 200 |

## 3. Validado por teste automatizado (sem necessidade de navegador)

- **Correção de fuso (o pedido mais concreto desta subfase)**: `src/lib/mes-cobranca.test.ts` prova que `formatarDataCalendario` devolve `24/01/2027` para a mesma data que antes virava `23/01/2027`. `tests/integration/platform-cobranca-dashboard.test.ts` (teste "DG") prova isso de ponta a ponta: grava `"2027-01-24"` via `atualizarCobranca`, lê de volta do Postgres, formata com a função real usada pela tela — resultado `24/01/2027`.
- **Ciclo de fatura (lançar → pagar → anular) com dados isolados**: já coberto por `tests/integration/platform-cobranca.test.ts` (8 testes) e `platform-cobranca-dashboard.test.ts` (7 testes) — idempotência por organização/mês, transação atômica fatura+pagamento, impossibilidade de anular fatura paga, exclusão de organizações Demo em todo cálculo. Todos os dados de teste são criados e destruídos dentro do próprio teste (`criarCenario`/`destruir()`), nunca tocam organizações reais.
- **Permissões**: testado que um operador sem o papel de acesso total (`PLATFORM_ADMIN`) não consegue lançar fatura nem alterar cobrança.
- **4189/4189 testes passando** no total, build de produção limpo.

## 4. Pendente — confirmação visual no navegador

Por instrução explícita desta subfase ("solicite apenas que eu realize o login diretamente no navegador, sem compartilhar credenciais"), a confirmação visual final fica com o Super Admin. Roteiro sugerido, em produção (`https://demo.syntaks.com.br/platform/cobranca`):

1. **Visão geral**: os 4 cards coloridos no topo (MRR/Recebido/Em aberto/Vencido) aparecem com ícone e são clicáveis; os gráficos aparecem logo abaixo deles (não lá embaixo da página); os 8 indicadores secundários aparecem numa grade compacta; "Receita por plano" é um gráfico de rosca.
2. **hboccia imóveis** (organização citada no pedido): abrir a ficha em Organizations → conferir se "Próxima cobrança" mostra `24/01/2027` tanto na área de Cobrança da organização quanto na aba Assinaturas da Central Financeira — ambas devem concordar agora.
3. **Assinaturas / Faturas / Inadimplência / Relatórios**: navegar pelas 5 abas, conferir que os links do menu lateral estão em português.
4. **Exportar CSV**: na aba Relatórios, clicar em "Exportar CSV" e abrir no Excel/Sheets — conferir que as datas também saem certas (sem o deslocamento de um dia).
