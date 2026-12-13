# 03 — Alternativas e custos

## Alternativa A — Recuperação nativa Neon (PITR de 6h + 1 snapshot manual, se o plano for Free)

| Critério | Avaliação |
|---|---|
| Segurança | Boa contra erro operacional recente; nula contra qualquer problema detectado depois de 6h |
| Facilidade de restauração | Alta — poucos cliques no painel (quando houver acesso) |
| Custo | R$0 (incluído no plano) |
| Dependência de terceiros | Total — depende inteiramente da infraestrutura/disponibilidade da Neon |
| Frequência | Contínua (WAL), mas janela curta |
| Retenção | 6 horas (Free) |
| Criptografia | Gerenciada pela Neon, não auditável a partir daqui |
| Controle de acesso | Painel Neon — depende de quem tem a conta (hoje não confirmado quem é) |
| Tempo estimado de recuperação | Minutos (segundo a documentação) |
| Perda potencial de dados | Mínima, SE detectado dentro de 6h |
| Complexidade operacional | Baixa |

## Alternativa B — Backup lógico (`pg_dump`/`pg_restore`)

| Critério | Avaliação |
|---|---|
| Segurança | Depende de onde o dump é armazenado — exige disciplina (nunca no Git, nunca em diretório público) |
| Facilidade de restauração | Média — exige rodar comandos, mas bem documentada e já testada nesta fase (`05-TESTE-DE-RESTAURACAO.md`) |
| Custo | R$0 em ferramentas (pg_dump é padrão do Postgres); custo de armazenamento do arquivo de dump (irrelevante em volume atual, dados do projeto são pequenos) |
| Dependência de terceiros | Nenhuma — só Postgres padrão |
| Frequência | Manual, a menos que automatizada (`09-PLANO-DE-AUTOMACAO.md`) |
| Retenção | Definida por quem opera (quantos arquivos manter) |
| Criptografia | Depende de onde o arquivo é guardado — não há criptografia nativa no `pg_dump` em si |
| Controle de acesso | Total — quem tem o arquivo tem o backup |
| Tempo estimado de recuperação | Minutos a poucas horas, dependendo do volume de dados (no teste desta fase, com dados pequenos, ~1 segundo) |
| Perda potencial de dados | Igual ao intervalo entre backups manuais/agendados |
| Complexidade operacional | Baixa-média — scripts já criados e testados (`scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`) |

## Alternativa C — Combinada (nativa Neon + backup lógico independente)

Soma as duas: a janela de 6h da Neon cobre o erro operacional recente (reversão rápida, sem downtime), e o backup lógico cobre o cenário que a Neon não cobre (detectado depois de 6h, ou se a própria conta/projeto Neon tiver um problema). **Esta é a alternativa recomendada** — ver `04-ESTRATEGIA-RECOMENDADA.md`.

## Estimativa de custos (nenhum novo recurso pago contratado nesta fase)

| Item | Custo estimado | Confiabilidade da estimativa |
|---|---|---|
| Manter o plano Free da Neon (decisão já vigente) | R$0 | Confirmado — decisão deliberada já documentada |
| Snapshot manual (Free, 1 já incluso) | R$0 | Documentado pelo fornecedor |
| Armazenamento de dumps `pg_dump` localmente (fora do Git) | R$0 — volume atual do banco é pequeno (confirmado no teste: ~190KB comprimido) | Medido nesta fase |
| Armazenamento de dumps em um bucket externo (ex.: R2, já em uso) | Irrelevante na escala atual (mesma ordem de grandeza que uma foto de imóvel) — não calculado com precisão por não ser necessário nesta decisão | Estimativa, não medição |
| Automação via GitHub Action + upload para storage externo (sugestão do próprio fornecedor) | Potencialmente R$0 (dentro do free tier de Actions/storage para o volume atual) até algumas unidades de dólar/mês, dependendo da frequência e retenção escolhidas | Não implementado, não medido |
| Upgrade do plano Neon para ter PITR mais longo nativamente | **Fora de escopo — decisão comercial, já vetada em fases anteriores** | — |

**Nenhum destes custos foi efetivamente incorrido nesta fase** — tudo acima é estimativa para decisão futura.
