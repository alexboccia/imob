# 07 — Banco de dados e migrations

## Schema

52 models, 46 `@@index`, 21 `@@unique`. `onDelete`: 14 Cascade (conteúdo de imóvel: Media, NearbyPlace, PropertyStatusHistory, PropertyAnalyticsEvent), 3 SetNull (FKs de ownership), resto Restrict implícito (relações de negócio que não devem permitir exclusão órfã, ex. `PropertyInterest.propertyId`) — padrão documentado extensivamente em comentários no próprio schema.

Novo model `PlatformStorageCleanupTask` (não commitado): `idempotencyKey` único, índices `[status, eligibleAt]` e `[organizationId]`, `organizationId`/`organizationSlug` deliberadamente sem relation (sobrevive à exclusão da Organization). Bem desenhado, não aplicado em produção.

Índices GIN usados corretamente para colunas array filtradas por `has`/`hasSome` (`Person.roles`, `Property.propertyFeatures`/`condoFeatures`).

## Migrations

77 migrations em `prisma/migrations/`. As 5 mais recentes: `add_top_bar_background_color`, `add_platform_settings`, `add_plan_description`, `add_platform_storage_cleanup_task` (não commitada/não aplicada), `migration_lock.toml`. A migration mais recente foi retestada do zero em banco isolado nesta fase (76/76 aplicadas sem erro, estrutura confirmada via `\d`).

## Queries potencialmente lentas

Listagens de alto volume (`imoveis/page.tsx`, `clientes/page.tsx`) usam `skip`/`take` (paginação real) e `select` explícito — nenhum `findMany` sem limite encontrado nessas telas. O único ponto de atenção é o inventário de órfãos administrativo (ver `06-IMAGENS-R2.md`), aceitável para seu contexto de uso.

## Crescimento de tabelas

Não auditado com dados reais de produção (pré-lançamento, sem histórico de uso real). Estrutura de índices parece adequada para os padrões de consulta observados no código (filtros por `organizationId` sempre indexados nos modelos tenant-scoped).

## Backup e restauração

`scripts/backup-postgres.sh` e `scripts/restore-postgres-test.sh` (não commitados, hardening feito na Fase 120):
- Backup: recusa sem `BACKUP_CONFIRM=yes`; redige credenciais antes de logar; `pg_dump -F c` + verificação de integridade via `pg_restore --list`; hash SHA-256; log JSONL. **Nunca executado contra produção**, só contra Postgres local — comentário explícito no código confirma essa limitação e exige credencial rotacionada por mecanismo seguro para qualquer uso futuro real.
- Restauração: recusa sem confirmação explícita; bloqueia por padrão qualquer destino que não seja localhost (exige flag extra para remoto, nunca produção); recusa restaurar sobre a própria origem; comparação opcional de contagem de tabelas origem/destino.
- Validado nesta e na fase anterior: dump real de 189.810 bytes contra Postgres local, hash confirmado, restauração validada (53/53 tabelas).

**Nenhuma lacuna de segurança encontrada nos scripts** — ambos com redação de credenciais e verificação de integridade.

## Neon — distinção de proveniência (importante)

As características reportadas pelo proprietário (projeto `imob`, plano Free, PostgreSQL 16, branch `production`, região AWS US East 2, histórico de retenção de 6 horas) **foram informadas visualmente pela interface do Neon, não verificadas por API, CLI ou qualquer meio automatizado nesta auditoria**. Esta sessão não se conectou a nenhum banco de produção e não usou a credencial exposta em chat (duas vezes, rotação pendente — ver `08-SEGURANCA-LGPD.md` e AUD-121-016). Qualquer decisão de produto/custo que dependa dessas características deve ser confirmada diretamente antes do lançamento.

## Integridade referencial

A exclusão de organização (`deletarOrganization`) respeita a ordem de FKs manualmente em cascata — ver `03-INVENTARIO-FUNCIONAL.md`. Nenhuma inconsistência de integridade referencial encontrada no schema ou nas migrations revisadas.

## Pendências

1. Rotação da credencial Neon exposta.
2. Confirmação do plano/projeto Neon real por acesso direto (não apenas visual).
3. Backup real de produção executado pelo menos uma vez, com restauração validada.
4. Migration `20261013011821_add_platform_storage_cleanup_task` aplicada em produção (bloqueante para publicar 120-D).
