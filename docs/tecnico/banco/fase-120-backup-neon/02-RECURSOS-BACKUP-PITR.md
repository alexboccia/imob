# 02 — Recursos de backup e PITR (documentado pelo fornecedor)

**Fontes oficiais, consultadas em 2026-10-13**: https://neon.com/docs/manage/backups, https://neon.com/docs/introduction/branch-restore, https://neon.com/pricing, https://neon.com/docs/cli/snapshots. Tudo abaixo é **documentado pelo fornecedor** — nenhum item foi confirmado contra a conta real de produção deste projeto (ver `01-ESTADO-ATUAL-NEON.md`).

## História/PITR — como funciona mecanicamente

A Neon mantém um histórico de mudanças (WAL) por uma janela configurável, chamada de **history window**. Dentro dessa janela, é possível restaurar uma branch raiz para qualquer instante, até o milissegundo:

1. A Neon encontra o LSN correspondente ao timestamp escolhido.
2. O compute da branch original é movido para uma nova branch "do passado".
3. A nova branch assume o nome da original (a connection string não muda).
4. A branch original (sem compute) é renomeada `{nome}_old_{timestamp}` — funciona como um backup automático do estado anterior ao restore.

**Importante**: restaurar sobrescreve TODOS os dados e o schema da branch (não é um merge). A operação só funciona em branches raiz (não em branches filhas). Conexões existentes são interrompidas por alguns segundos.

## Janela de histórico por plano — valor exato confirmado na documentação

| Plano | Janela de histórico (PITR) | Snapshots manuais | Snapshots agendados | "Instant restore" (recurso separado) |
|---|---|---|---|---|
| **Free** | **6 horas** (limitado a 1 GB) | **1 por projeto** | Não disponível | Não disponível |
| Launch/Scale (pago) | Até 30 dias (faixa documentada "de 1 a 30 dias, dependendo do plano" — valor exato por plano específico não encontrado nesta consulta) | 100 por projeto | Disponível | Disponível, cobrado a US$0,20/GB-mês |

**Leitura crítica para esta auditoria**: **se a conta de produção estiver de fato no plano Free (não confirmado, mas é a suposição mais provável dado o histórico de decisões deste projeto), a janela de recuperação automática é de apenas 6 horas, limitada a 1 GB.** Isso é um mecanismo real e documentado, mas é uma janela muito curta — um problema detectado mais de 6 horas depois de introduzido não seria recuperável por esse mecanismo.

## Snapshot manual (Free: 1 por projeto)

- Criado pelo Console (página "Backup & restore") ou via CLI (`neon snapshots create`, requer `neonctl` — **não disponível nesta sessão**).
- Pode ser restaurado para qualquer branch do projeto.
- **Limitação do Free**: só 1 snapshot manual por projeto — criar um segundo provavelmente substitui ou é rejeitado (comportamento exato não confirmado, documentação não detalha).

## Backup lógico (pg_dump/pg_restore) — alternativa recomendada pelo próprio fornecedor

A documentação da Neon recomenda explicitamente `pg_dump`/`pg_restore` para "continuidade de negócio, recuperação de desastres ou conformidade" — tratado como complementar ao PITR nativo, não como substituto. Pontos técnicos documentados:
- **Usar connection string SEM pooling** para `pg_dump` (conexões com pool não suportam os `SET` de sessão que o `pg_dump` usa — problema conhecido do PgBouncer).
- Formato customizado (`-F c`) é recomendado para restauração seletiva/paralela; dump SQL plano é mais portátil.
- `pg_dumpall` e a opção `-C`/`--create` **não são suportados** pela Neon.
- Ao restaurar, usar `-O`/`--no-owner` se os objetos de origem pertenciam a roles diferentes.
- Versão do cliente (`pg_dump -V`) deve corresponder à versão major do servidor de origem.

## Automação sugerida pelo próprio fornecedor (não implementada nesta fase)

A Neon documenta um guia de 2 partes para `pg_dump` automatizado: exportação noturna para AWS S3 via GitHub Action, com retenção configurável. **Não implementado nesta fase** — exigiria criar um bucket S3 (ou reaproveitar o R2 já existente) e um workflow de CI com credenciais de produção, decisão de custo/infraestrutura fora do escopo autorizado aqui (ver `09-PLANO-DE-AUTOMACAO.md`).

## Conclusão desta parte

Existe, sim, um mecanismo de recuperação nativo documentado pelo fornecedor mesmo no plano Free (janela de 6h + 1 snapshot manual) — mas é fraco (janela curta) e **não confirmado como de fato habilitado/configurado na conta real de produção deste projeto**. A estratégia recomendada (`04-ESTRATEGIA-RECOMENDADA.md`) não depende apenas disso.
