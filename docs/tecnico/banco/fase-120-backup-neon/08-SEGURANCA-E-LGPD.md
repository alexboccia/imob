# 08 — Segurança e LGPD

## Requisitos atendidos pelo desenho desta fase

| Requisito | Como é atendido |
|---|---|
| Backup consistente | `pg_dump` produz um snapshot transacionalmente consistente por design do próprio PostgreSQL |
| Armazenamento seguro | `backups/` adicionado ao `.gitignore` — nunca entra no histórico do Git. Regra explícita no script e neste documento: mover para armazenamento com controle de acesso, nunca deixar em diretório servido pela aplicação (`public/`, por exemplo) |
| Criptografia | **Não implementada nesta fase** — `pg_dump` não criptografa por padrão; se o armazenamento externo escolhido no futuro já criptografar em repouso (ex.: a maioria dos provedores de object storage), isso resolve; caso contrário, precisa de uma etapa adicional (`gpg`/similar) antes de mover o arquivo — registrado como pendência, não resolvido aqui |
| Acesso restrito | Depende de onde o arquivo for armazenado — decisão operacional futura, fora do escopo de código desta fase |
| Separação entre produção e cópias | Garantida pelo próprio design: o dump é um arquivo separado, nunca escrito de volta à origem |
| Retenção definida | **Não definida nesta fase** — fica como decisão de quem operar o backup recorrente (`09-PLANO-DE-AUTOMACAO.md`) |
| Verificação de integridade | `pg_restore --list` (passo 5 do runbook) confirma que o arquivo não está corrompido sem precisar restaurar |
| Teste de restauração | Executado nesta fase, em ambiente isolado (`05-TESTE-DE-RESTAURACAO.md`) |
| Registro de execução | **Não implementado nesta fase** — os scripts imprimem no console, mas não gravam um log persistente de "quando o último backup foi feito". Registrado como melhoria futura |
| Procedimento de recuperação | Documentado em `07-RUNBOOK-BACKUP-RESTORE.md` |
| Proteção de dados pessoais | Ver seção LGPD abaixo |

## LGPD — o que um backup de produção conteria

Um `pg_dump` de produção conteria dados pessoais reais (nome/e-mail/telefone de clientes e corretores nas tabelas `people`, `organization_members`, `users`, etc.) — isso é inerente a qualquer backup funcional, não uma falha de desenho. As obrigações relevantes:

- **Nunca** deixar esse arquivo em local público ou sem controle de acesso (já coberto pela regra de nunca usar `public/` ou o Git).
- **Minimizar quem tem acesso** ao arquivo de backup — mesma doutrina de "menor privilégio" já aplicada a outras credenciais do produto.
- **Retenção limitada** — backups antigos sem necessidade de retenção legal/operacional específica deveriam ser apagados, não acumulados indefinidamente (decisão de prazo fica para quem operar — `09-PLANO-DE-AUTOMACAO.md`).
- **Nunca** incluir um dump real em nenhum relatório, log ou documento deste projeto — confirmado: nenhum dado do `pg_dump` de teste local (que não tinha dado pessoal real, só fixtures de desenvolvimento) foi copiado para nenhum documento desta fase, só contagens agregadas.

## O que esta fase NÃO fez (importante dizer explicitamente)

- Não gerou nenhum backup de dados reais de produção (nenhuma credencial disponível).
- Não definiu uma política formal de retenção.
- Não implementou criptografia do arquivo de dump.
- Não registrou execuções em um log de auditoria dedicado.

Essas quatro lacunas ficam registradas em `10-PENDENCIAS-E-BLOQUEIOS.md` como itens a resolver antes de um backup real de produção ser tratado como "operacionalizado", mesmo que o mecanismo já esteja comprovadamente funcional.
