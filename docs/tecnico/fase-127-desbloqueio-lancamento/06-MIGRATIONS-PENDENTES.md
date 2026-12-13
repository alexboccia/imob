# 06 — Migrations pendentes

## Reaproveitamento de evidência (sem repetição redundante)

Nenhuma alteração de schema ocorreu entre o final da Fase 126 e esta fase. As 3 migrations pendentes já foram validadas em 3 cenários completos na Fase 126 (`docs/tecnico/fase-126-preparacao-final/08-MIGRATIONS.md`) — banco novo, banco existente com dados representativos, e simulação da sequência real de publicação via `scripts/migrate-deploy.ts`. Resultado: zero perda de dados nos três, com evidência real (contagens de tabela idênticas antes/depois, saída real do script de deploy).

## Sequência exata das migrations pendentes

```
1. 20261013011821_add_platform_storage_cleanup_task
2. 20261013175310_add_organization_default_commission_percent
3. 20261014031758_add_organization_is_demo
```

Ordem fixa pelo timestamp — sem dependência entre elas (tabelas/colunas distintas).

## Verificações (reconfirmadas, sem repetir a execução completa)

| Item | Resultado |
|---|---|
| Ordem | Fixa, sem dependência cruzada |
| Compatibilidade | Confirmada contra as 75 migrations anteriores (Fase 126) |
| Preservação de dados | Confirmada (zero perda, Fase 126) |
| Riscos de locks | Nenhum — `CREATE TABLE`/`CREATE TYPE`/`ADD COLUMN` com `DEFAULT` não exigem reescrita de tabela em Postgres moderno para colunas simples (bool/decimal nullable ou com default), e as tabelas afetadas (`organizations`, `organization_settings`) são pequenas no estágio atual do produto |
| Índices | 3 novos índices (tarefa de limpeza), nenhum sobre tabela com volume relevante hoje |
| Constraints | Unique em `idempotencyKey`, sem conflito possível em tabela nova e vazia |
| Tempo de execução estimado | Sub-segundo no volume real do produto hoje (mesma ordem de grandeza medida nos testes locais, que usam volume comparável ao de produção neste estágio pré-comercial) |
| Estratégia de recuperação | Todas as 3 são aditivas — rollback de código é seguro mesmo com elas já aplicadas (ver `08-ROLLBACK.md`) |

## Nenhuma inconsistência nova encontrada

Confirmado — nenhuma correção de migration foi necessária nesta fase.

---

## AUTORIZAÇÃO OPERACIONAL 127-A4 — MIGRATIONS EM PRODUÇÃO

**Mecanismo real**: as 3 migrations são aplicadas automaticamente pelo Job de pre-deploy `imob2` (`scripts/migrate-deploy.ts`) no momento do próximo deploy — não é uma ação manual separada, é parte do deploy (127-A5).

**Pré-requisitos**: credencial rotacionada (127-A1) + backup real validado (127-A2/A3), para que exista uma rede de segurança antes de qualquer migration tocar o schema de produção.

**Risco**: nenhum identificado além do inerente a qualquer migration aditiva (nenhum). Risco residual: se o Job `imob2` falhar por qualquer motivo não relacionado ao SQL (ex.: timeout de conexão), a documentação existente (`docs/operations/deployment-runbook.md`, seção 3.3.1) já cobre o procedimento de diagnóstico.

**Esta operação NÃO foi executada.** Ocorrerá automaticamente como parte do deploy (127-A5), nunca isoladamente.
