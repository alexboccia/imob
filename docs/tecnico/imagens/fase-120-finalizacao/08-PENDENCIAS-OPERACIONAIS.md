# 08 — Pendências operacionais

Distinção explícita pedida nesta e nas fases anteriores: implementado-e-testado vs. implementado-mas-não-ativado vs. pendente-de-acesso-externo vs. pendente-de-dado-real vs. pendente-de-publicação vs. bloqueante-para-lançamento.

| Pendência | Classificação | Depende de |
|---|---|---|
| Rotação da credencial Neon exposta (duas vezes em chat) | **Pendente de acesso externo**, decisão adiada pelo proprietário | Acesso ao painel Neon + DigitalOcean — adiado para a etapa final de lançamento, por decisão explícita |
| Confirmação do plano/projeto Neon real | Pendente de acesso externo | Mesma dependência acima |
| Backup real de produção executado pelo menos uma vez | Pendente de acesso externo + credencial rotacionada | Mesma dependência acima |
| Restauração de um backup real de produção testada | Pendente de acesso externo + credencial rotacionada | Mesma dependência acima |
| Migration `20261013011821_add_platform_storage_cleanup_task` aplicada em produção | **Bloqueante para publicar 120-D** | Os três itens acima |
| Publicação das Etapas 120-D/E em produção | Pendente de publicação | Migration aplicada (acima) |
| Validação visual da compressão com fotos reais autorizadas | **Bloqueante para ativar 120-B** | Pendente de dado real — amostra de fotos reais ainda não disponível nesta sessão |
| Ativação de `PROPERTY_IMAGE_COMPRESSION_ENABLED=true` em produção | Pendente de publicação (ativação, não deploy) | Validação visual acima |
| Reencode retroativo real de fotos legadas | Implementado-mas-não-ativado (só o gate existe) | Decisão de produto própria, nunca desenhada em detalhe |
| Quarentena de órfãos antes de remoção definitiva | Não implementado | Decisão de produto, registrada como proposta desde a Fase 120 original |
| Cruzamento do inventário de órfãos com `OrganizationBranding`/`OrganizationSettings` | Implementado parcialmente (Media + materiais, não hero/logo) | Melhoria futura, não bloqueante |
| Automação de backup periódico | Avaliada, não implementada | Decisão de custo/infraestrutura, avaliada como desproporcional ao estágio atual |

## O que é genuinamente bloqueante para o lançamento comercial real

1. Rotação da credencial — **decisão já tomada pelo proprietário de adiar, registrada e respeitada nesta fase**, mas continua sendo pré-requisito de segurança antes de qualquer operação administrativa real (backup de produção, migration de produção).
2. Backup real + restauração real comprovados — pré-requisito explícito para publicar 120-D/E, nunca contornado.
3. Validação visual da compressão — pré-requisito explícito para ativar 120-B, nunca contornado.

## O que NÃO é bloqueante (engenharia já concluída, só aguardando esses três itens)

Todo o resto: código das Etapas 120-A, 120-B (desligada), 120-C já em produção; código das Etapas 120-D/E completo e testado localmente; scripts de backup/restore aperfeiçoados e testados; suíte de testes completa (unitária, integração, E2E) aprovada.
