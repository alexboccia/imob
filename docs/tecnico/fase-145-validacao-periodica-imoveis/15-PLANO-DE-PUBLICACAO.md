# 15 — Plano de publicação

## Estado atual do deploy (bloqueio operacional, anterior a esta fase)

O deploy automático da DigitalOcean está travado desde a publicação da
Fase 144 (commit `d52a210`) — mais de uma hora sem propagar no momento
em que esta fase começou, bem acima do padrão (~5 min) observado no
resto da sessão. **Não é causado por este código.** Sem acesso
funcional a `doctl`/`gh` nesta sessão para diagnosticar o painel
diretamente.

## Pré-condições antes de publicar esta fase

1. Confirmar com o dono da conta que o deploy voltou a propagar
   normalmente (qualquer commit novo chega a produção em alguns
   minutos).
2. Confirmar backup recente e restaurável do banco de produção (pedido
   explícito da autorização desta fase — não verificável só com o
   código).
3. Revisar o diff final (20 arquivos, só desta fase — ver
   `16-RELATORIO-FINAL.md`).

## Passo a passo

1. `git push` do commit desta fase (isolado, sem misturar outras
   pendências).
2. Acompanhar o deploy da DigitalOcean (o pre-deploy já roda
   `prisma migrate deploy` automaticamente — as duas migrations desta
   fase aplicam sozinhas, sem ação manual adicional).
3. Confirmar a saúde da aplicação (`/api/health`).
4. Smoke test: `/app/configuracoes` mostra a seção nova; `/app/validacao-imoveis`
   carrega; `/[orgSlug]/validar-imovel/[token-inválido]` devolve a
   página de "link indisponível" (nunca 500).
5. Confirmar que NENHUMA organização está com a automação ativa
   (`propertyValidationEnabled = false` em todas — é o default, mas
   vale confirmar que nenhuma migration/seed anterior já tenha ligado
   alguma por engano).
6. **Não configurar o Scheduled Job ainda** — só depois que o time
   decidir, organização por organização, quando ativar a automação de
   verdade (ver `10-AUTOMACAO-E-LEMBRETES.md`).

## Rollback

Migrations só aditivas — reverter o código (um `git revert` do commit)
não exige reverter o schema: as colunas/tabelas novas simplesmente
ficam sem uso, sem quebrar nada do que já existia.

## O que esta fase NÃO autoriza

- Nenhuma automação dispara sozinha até o Scheduled Job ser configurado
  manualmente (ação fora do código).
- Nenhum e-mail real é enviado à organização Demo.
- Nenhuma campanha em massa — mesmo com a automação ligada, o
  processamento respeita os tetos de volume por execução (ver
  `10-AUTOMACAO-E-LEMBRETES.md`).
