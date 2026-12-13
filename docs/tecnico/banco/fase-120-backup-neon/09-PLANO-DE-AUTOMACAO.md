# 09 — Plano de automação (avaliação, não implementado)

## Viabilidade

A própria documentação da Neon sugere um caminho concreto: exportação `pg_dump` noturna via GitHub Action, upload para um bucket (S3 na documentação do fornecedor; este projeto já usa Cloudflare R2, reaproveitável pelo mesmo princípio). É tecnicamente viável e de baixo custo na escala atual deste produto.

## O que precisaria ser decidido/contratado (nenhum destes passos foi feito nesta fase)

| Item | Decisão necessária |
|---|---|
| Agendamento | Frequência (diária? mais frequente?) — decisão operacional, não técnica |
| Rotação/retenção | Quantos backups manter (ex.: últimos 7 diários + últimos 4 semanais) — decisão operacional |
| Alertas de falha | Precisa de um canal (e-mail/Slack/outro) para avisar se o job de backup falhar — nenhum mecanismo desse tipo existe hoje no produto fora do Sentry (que monitora a aplicação, não jobs de infraestrutura) |
| Criptografia | Se o bucket de destino não criptografar automaticamente em repouso, precisa de uma etapa adicional antes do upload |
| Custos | Armazenamento de alguns MB a poucos GB de dump por backup, multiplicado pela retenção escolhida — ordem de grandeza muito baixa na escala atual (confirmado: dump de teste ficou em ~190KB) |
| Monitoramento | Confirmar periodicamente que o último backup é recente — não implementado |
| Credencial de produção no CI | Um workflow de GitHub Actions precisaria de acesso de leitura ao banco de produção — implica guardar essa credencial como secret do repositório, uma superfície de risco nova que precisa de aprovação explícita antes de existir |

## Recomendação

**Não implementar automação agora.** Justificativa: o volume de dados e a frequência de mudanças do produto, neste estágio pré-lançamento comercial real, não justificam a complexidade/risco de guardar uma credencial de produção em CI. O procedimento manual (`07-RUNBOOK-BACKUP-RESTORE.md`), executado antes de cada migration de risco (como a 120-D) e periodicamente por decisão de quem opera, é proporcional ao risco real atual.

**Reavaliar quando**: houver o primeiro cliente pagante real com dados que importam de verdade (ver fases comerciais anteriores, "piloto comercial") — nesse momento, a automação passa a ser proporcional ao risco, e o custo de configurar a credencial de CI com segurança (secret do GitHub, escopo mínimo) se justifica.

## Nenhuma infraestrutura nova foi contratada ou ativada nesta fase.
