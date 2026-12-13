# 01 — Estado atual do Neon (produção)

**Método**: nenhum acesso ao painel ou à API da Neon está disponível nesta sessão — confirmado novamente nesta fase (`which neonctl`/`neon`: não encontrados; nenhuma variável `NEON_API_KEY`/similar no ambiente; nenhuma credencial desse tipo em nenhum arquivo do repositório). Tudo abaixo é classificado explicitamente como **Confirmado no projeto**, **Documentado pelo fornecedor** ou **Não verificado** — nunca misturado.

## Identificação do ambiente

| Item | Classificação | Valor |
|---|---|---|
| Projeto Neon associado à produção | **Não verificado** | Sem acesso ao painel/API |
| Plano efetivamente contratado | **Não verificado** | Decisão documentada em fases anteriores é permanecer no Free (nunca fazer upgrade) — isso é uma DECISÃO registrada, não uma CONFIRMAÇÃO de que a conta está de fato no Free hoje |
| Versão do PostgreSQL em produção | **Não verificado** | Neon suporta PostgreSQL 14 a 17 (documentado pelo fornecedor); a versão específica da conta de produção não é visível a partir deste repositório |
| Branch de produção | **Não verificado** | Presumivelmente a branch `main`/padrão do projeto Neon (convenção do fornecedor), não confirmado para esta conta |
| Configuração de conexão | **Confirmado no projeto** (parcial) | `DATABASE_URL` é lida de variável de ambiente de produção (DigitalOcean), nunca versionada — confirmado por `docs/operations/deployment-runbook.md`. O valor em si nunca foi, e não deve ser, exibido nesta ou em nenhuma sessão |
| Política de retenção configurada na conta | **Não verificado** | — |
| Recursos de recuperação habilitados na conta | **Não verificado** | — |
| Backups ou snapshots já existentes na conta | **Não verificado** | — |
| PITR/histórico habilitado e sua janela real | **Não verificado** | Ver `02-RECURSOS-BACKUP-PITR.md` para o que é documentado pelo fornecedor por plano |
| Limitações e custos do plano Free | **Documentado pelo fornecedor** | Ver `02-RECURSOS-BACKUP-PITR.md` |

## Por que isto não pôde ser confirmado nesta fase

Esta é a mesma lacuna já registrada em `docs/operations/database-restore-runbook.md` desde fases muito anteriores deste projeto (nunca resolvida) e reconfirmada na Fase 120 (publicação parcial): nenhuma sessão de trabalho neste projeto teve acesso ao painel Neon, a uma `NEON_API_KEY` ou a `neonctl` configurado. Isto não é uma suposição — é uma verificação ativa repetida (comando `which`, busca por variável de ambiente, busca por referência no repositório) que retorna negativo todas as vezes.

## O que isto significa para a decisão de publicar 120-D/E

Sem confirmação do plano real, qualquer afirmação sobre "o que está disponível" seria uma suposição. Esta auditoria trata a conta como **potencialmente no plano Free** (a decisão deliberada já documentada de nunca fazer upgrade sustenta essa suposição como a mais provável, mas não a confirma) e usa os limites do Free como o cenário mais conservador para decidir a estratégia (`04-ESTRATEGIA-RECOMENDADA.md`) — nunca presumindo um recurso de plano pago sem evidência.
