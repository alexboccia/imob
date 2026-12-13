# 07 — Decisões pendentes (Fase 118)

1. Confirmar o estado real do catálogo de planos em produção (preço/limites/módulos) antes de qualquer alteração — os valores auditados vêm de seed/script, não do banco real.
2. Aprovar, rejeitar ou ajustar a recomendação de limites (Alternativa 2 — Equilibrada, `06-RECOMENDACAO-COMERCIAL.md`) ou escolher uma das outras duas alternativas de `04-CENARIOS-LIMITES.md`.
3. Decidir se vale medir o tamanho médio real de foto enviada (amostra do bucket R2 de produção) antes de aprovar um novo limite de fotos/imóvel, ou se os cenários ilustrativos desta fase são suficientes para decidir.
4. Confirmar o tier real de DigitalOcean e de Sentry em uso em produção (não verificável nesta sessão) — necessário para validar os cenários de rateio de custo fixo em `03-SIMULACAO-MARGENS.md`.
5. Decidir se a correção da lacuna de `PlanModule` abre como fase técnica independente agora, ou fica para depois da decisão de limites (não é bloqueante para editar limites de planos existentes, só para criar planos novos).
6. Definir um plano de monitoramento do uso agregado de armazenamento da Neon (teto de 20GB da conta Free) conforme a base de organizações crescer — nenhum mecanismo de alerta foi encontrado nesta auditoria.
7. Confirmar se o volume atual de e-mails transacionais (Resend) está dentro do limite diário do Free (100/dia) — risco operacional não verificável nesta sessão.
8. Após a decisão de limites, confirmar o plano definitivo da Imobiliária Demo (PREMIUM) refletir os valores decididos antes de sua criação.
