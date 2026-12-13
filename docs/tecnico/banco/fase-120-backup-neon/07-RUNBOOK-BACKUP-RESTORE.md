# 07 — Runbook: backup antes do deploy e procedimento de recuperação

**Pré-requisito de todo este runbook**: acesso à connection string de produção (sem pooling), que esta sessão não tem e não deve ter. Os passos abaixo são executáveis por quem tiver esse acesso, seguindo exatamente este procedimento.

## 1. Identificação do banco correto

Confirmar, antes de qualquer coisa, que a `DATABASE_URL` em uso é de fato a de produção (nome do projeto/branch Neon, nunca presumido pelo nome da variável de ambiente isoladamente) — erro aqui faria backup do banco errado.

## 2. Verificação de conexão

```bash
psql "$DATABASE_URL" -c "SELECT current_database(), count(*) FROM organizations;"
```
Confirma que a conexão funciona e dá uma noção do volume de dados antes do backup.

## 3. Execução do backup

```bash
BACKUP_CONFIRM=yes DATABASE_URL="<connection string SEM pooling>" ./scripts/backup-postgres.sh
```
Gera `backups/backup-<timestamp>.dump`. **Usar a connection string sem pooling** (recomendação da própria Neon) — normalmente a variante `-pooler` tem um host diferente; confirmar qual é a direta antes de rodar.

## 4. Armazenamento protegido

Mover o arquivo gerado para um local com controle de acesso apropriado (nunca o repositório Git, nunca um diretório servido publicamente pela aplicação — ver `08-SEGURANCA-E-LGPD.md`). Esta fase não define qual serviço de armazenamento externo usar (decisão operacional), só a regra de nunca deixar o dump em `backups/` do working tree por mais tempo que o necessário para movê-lo.

## 5. Verificação de integridade

```bash
pg_restore --list backups/backup-<timestamp>.dump | head -20
```
Confirma que o arquivo não está corrompido e lista o conteúdo sem precisar restaurar de fato.

## 6. Confirmação da capacidade de restauração

Rodar `scripts/restore-postgres-test.sh` contra um banco de teste descartável (nunca produção), seguindo exatamente o procedimento validado em `05-TESTE-DE-RESTAURACAO.md`. Confirmar contagens de tabelas/linhas e `npx prisma migrate status` antes de confiar no backup.

## 7. Revisão da migration

Reler o SQL da migration a ser aplicada (`06-AUDITORIA-MIGRATION-120-D.md` para o caso específico desta pendência) — confirmar que é aditiva, sem `DROP`/`ALTER` destrutivo.

## 8. Preparação do deploy

Seguir o procedimento já existente (`docs/operations/deployment-runbook.md`) — push para `main`, Job de pre-deploy `imob2` aplica a migration antes do serviço novo receber tráfego.

## 9. Verificação pós-migration

```bash
psql "$DATABASE_URL" -c "SELECT count(*) FROM platform_storage_cleanup_tasks;"
```
(ou a tabela relevante à migration do momento) — confirma que a tabela nova existe e está vazia (esperado, recém-criada), sem erro de conexão.

## 10. Procedimento de recuperação (se algo der errado)

1. Se a migration falhar: o Job de pre-deploy já bloqueia o deploy automaticamente (comportamento documentado do pipeline existente) — a versão anterior continua no ar, nenhuma ação manual necessária além de investigar o log do Job.
2. Se a migration aplicar mas o código novo causar problema: rollback de aplicação (reverter para o deploy anterior na DigitalOcean) — migration aditiva não impede isso, já que código antigo nunca consulta a tabela nova.
3. Se os DADOS ficarem corrompidos por algum motivo não relacionado à migration em si: restaurar o backup do passo 3 contra um banco de teste primeiro (nunca direto em produção), validar, e só então decidir como promover (apontar `DATABASE_URL` pra uma branch Neon restaurada, ou fazer um restore seletivo) — mesmo procedimento já documentado em `docs/operations/database-restore-runbook.md` seção 2, agora com a camada de backup lógico como complemento.

## Nota final

Este runbook **não foi executado contra produção nesta fase** (passos 1-4 e 8-10 exigem credencial/decisão que esta sessão não tem/não deve tomar). O que foi executado e comprovado são os passos 3, 5 e 6, contra um ambiente local isolado (`05-TESTE-DE-RESTAURACAO.md`).
