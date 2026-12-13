# 10 — Pendências e bloqueios

## O que esta fase resolve

- Comprova, com teste real (não só leitura de documentação), que um mecanismo de backup/restauração lógica (`pg_dump`/`pg_restore`) funciona corretamente contra o schema real deste projeto, incluindo a tabela da Etapa 120-D.
- Entrega scripts seguros e testados (`scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`) para quem tiver acesso à credencial de produção executar o procedimento real.
- Confirma, com fonte oficial e precisa, que existe também um mecanismo nativo da Neon (janela de 6h + 1 snapshot manual no Free) — fraco, mas real, e não exige nenhuma ação para existir.
- Confirma que a migration da Etapa 120-D em si é segura, pequena e aditiva — nunca foi esse o problema.

## O que esta fase NÃO resolve (bloqueios genuínos que permanecem)

1. **Confirmação da conta real de produção** — plano contratado, projeto, branch, se o snapshot/PITR estão de fato configurados como a documentação do fornecedor descreve. Exige acesso ao painel/API Neon, que esta sessão não tem.
2. **Execução real do backup contra produção** — exige a connection string real de produção, que esta sessão não tem e não deveria ter.
3. **Teste de restauração usando um backup real de produção** (em vez de dados de desenvolvimento local) — mesma dependência do item 2.
4. **Política de retenção, criptografia e registro de execução formalizados** — decisões operacionais ainda não tomadas (`08-SEGURANCA-E-LGPD.md`).

## Decisão sobre publicar 120-D/E

**Esta auditoria não declara o pré-requisito "backup/recuperação de produção comprovadamente utilizável" como totalmente atendido** — porque os itens 1-3 acima continuam sem confirmação contra a conta REAL de produção, apesar do mecanismo em si estar agora comprovadamente funcional em ambiente equivalente.

Dito de outro modo: esta fase reduz a incerteza (de "nada foi testado, nada se sabe sobre a Neon" para "o mecanismo funciona, e sabemos exatamente o que a Neon documenta sobre o Free") mas não a elimina — a lacuna final é estritamente de ACESSO (credencial/painel), não de conhecimento técnico ou de ferramenta.

## O que falta, objetivamente, para resolver de vez

1. Alguém com acesso à conta Neon real confirma o plano/projeto/branch e preenche `01-ESTADO-ATUAL-NEON.md` com valores reais (não "Não verificado").
2. Essa mesma pessoa roda `scripts/backup-postgres.sh` uma vez contra a `DATABASE_URL` real de produção (sem pooling), confirma que o arquivo é gerado corretamente.
3. Restaura esse backup real contra um banco de teste (nunca produção), repetindo as verificações de `05-TESTE-DE-RESTAURACAO.md` agora com dado real.
4. Só então a migration 120-D pode ser aplicada com o pré-requisito genuinamente atendido.

Nenhum desses três passos pode ser feito por esta sessão sem a credencial correspondente.
