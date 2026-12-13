# 27 — Restauração isolada executada: backup real comprovadamente recuperável

**CONFIRMADO EM PRODUÇÃO (como origem) e EM AMBIENTE ISOLADO (como destino).** Autorizado explicitamente pelo proprietário. Primeira restauração real do backup de 127-A2.

## 1. Execução

| Campo | Valor |
|---|---|
| Origem | `backups/backup-20261015T010932Z.dump.enc` (127-A2) |
| Destino | Banco `fase127a3_restauracao_isolada`, container Docker local `projeto-imoveis-db-1` — nunca produção |
| Resultado | **Sucesso total, zero erros** — todas as TYPEs, tabelas, sequências, constraints, índices e FKs recriados sem exceção |

## 2. Validação técnica

| Verificação | Resultado |
|---|---|
| Tabelas restauradas | **52/52** |
| FKs com constraint inválida | **0** |
| Sequência `properties_code_seq` | Restaurada, `last_value = 100011` |
| `npx prisma migrate status` contra o banco restaurado | **75 aplicadas, 3 pendentes** — exatamente as 3 migrations já conhecidas como pendentes em produção (`add_platform_storage_cleanup_task`, `add_organization_default_commission_percent`, `add_organization_is_demo`). Confirma de forma independente que o backup reflete fielmente o estado real de produção, sem corrupção nem inconsistência de schema. |

## 3. Consistência (contagens agregadas, nenhum dado de linha exibido)

Dados reais recuperados com sucesso — números confirmam um ambiente pré-comercial de baixo volume, consistente com o estágio conhecido do projeto: 3 organizações, 11 imóveis, 3 usuários, 4 membros de organização, 75 linhas de histórico de migrations, entre outras tabelas auxiliares com contagens pequenas ou zero (ex.: faturamento, pagamentos — ainda não utilizados). Nenhuma tabela ficou vazia quando deveria ter dado (ex.: `organizations`, `properties`, `users`, `modules`, `plans`, `permissions` — todas com contagem compatível com um sistema em uso real).

**Critério de sucesso cumprido**: a validação não se apoiou só na existência das 52 tabelas — contagens de linha reais, ausência de erro de FK, e a checagem independente via `prisma migrate status` compõem evidência de recuperação genuína, não apenas estrutural.

## 4. Preservação do backup original

| Verificação | Resultado |
|---|---|
| SHA-256 do original (`backups/`), após o teste | `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624` — **idêntico** ao antes do teste |
| SHA-256 da segunda cópia (iCloud), após o teste | `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624` — **idêntico** |

Confirmado: o processo de restauração só **leu** o arquivo de backup — nunca o modificou, moveu ou apagou, em nenhuma das duas cópias.

## 5. Limpeza

- Ambiente de teste (`fase127a3_restauracao_isolada`) removido (`DROP DATABASE`) — descartável por desenho, nenhuma perda.
- Script e cópia temporária do backup dentro do container removidos — confirmado `/tmp` sem vestígio.
- Nenhuma credencial, segredo, ou dado pessoal permanece em qualquer lugar além do backup original (2 cópias) e da própria produção.

## 6. Segurança

Nenhum dado de linha específica foi exibido em nenhum momento — só contagens agregadas. Nenhuma integração, webhook, notificação ou envio de mensagem foi executado a partir dos dados restaurados. A aplicação (Next.js) nunca foi apontada para este banco. Porta do banco de teste nunca exposta além de `localhost`.

---

## VEREDITO FINAL DA FASE 127-A3: BACKUP REAL DE PRODUÇÃO COMPROVADAMENTE RECUPERÁVEL — RESTAURAÇÃO TÉCNICA, CONSISTÊNCIA E RECUPERABILIDADE CONFIRMADAS EM AMBIENTE ISOLADO, COM EVIDÊNCIA INDEPENDENTE (`prisma migrate status`).

## Pendências remanescentes da Fase 127

1. ~~Confirmação do proprietário de que a frase de criptografia foi salva num cofre de senhas~~ — **confirmado 2026-10-14**.
2. **Rotação da credencial `neondb_owner`** — P0, agora com um backup real validado como pré-requisito satisfeito. Próxima prioridade natural, mas **não autorizada automaticamente** por este documento — exige autorização específica, seguindo o procedimento já preparado em `19-ESTABILIZACAO-PRE-ROTACAO.md`/`18-EXECUCAO-127-A1.md` (incluindo o uso de `MIGRATE_DEPLOY_MODE=skip-intentional` no primeiro deploy pós-rotação).
3. Decisão sobre aplicar as 3 migrations pendentes em produção — depende da rotação (acima) e da autorização de deploy (127-A5).
