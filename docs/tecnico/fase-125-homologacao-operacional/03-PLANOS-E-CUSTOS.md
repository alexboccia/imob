# 03 — Planos e custos

## Preservação confirmada

BASICO com CRM e sem Pipeline — reconfirmado por código (`src/app/app/pipeline/page.tsx:94,110`, `src/lib/plan-catalog.ts`). Nenhum preço/limite proposto foi ativado — `src/lib/plan-catalog.ts` continua com os valores reais vigentes (BASICO R$99/PRO R$249/PREMIUM R$499; 50/250/1000 imóveis).

## 1. Custos estimados

Reaproveitado o estudo da Fase 124 (`08-ESTUDO-CUSTOS.md`), que já distinguia estimativa de dado confirmado. Nenhum dado novo de tarifa de provedor foi obtido nesta fase (restrição explícita de não contratar/consultar serviços com credencial exposta).

## 2. Limites técnicos

Confirmado (reverificação de código, não só leitura de documento): `verificarLimiteImoveis`/`verificarLimiteFotos`/`verificarLimiteUsuarios` aplicados no backend; `CRM_CLIENTS` com `pg_advisory_xact_lock`. Gap real confirmado (não nesta fase, herdado e revalidado): limite de usuários não é revalidado na aceitação de convite.

## 3. Recursos disponíveis

Matriz funcional (`docs/tecnico/fase-124-comercializacao/02-MATRIZ-FUNCIONAL.md`) revalidada sem alteração — nenhuma verificação comercial encontrada baseada só em interface.

## 4. Diferenciação entre planos

Efetiva para: módulo `crm`, `pipeline`, `custom-domain`, `email-domain`, `email`, e os 4 limites numéricos (PROPERTIES/USERS/PHOTOS_PER_PROPERTY/CRM_CLIENTS). Inefetiva (decorativa) para os demais 13 módulos do catálogo — ver `02-MODULOS-COMERCIAIS.md`.

## 5. Sustentabilidade financeira

**Não pode ser confirmada ou refutada com os dados disponíveis** — mesma conclusão da Fase 121 e 124, inalterada. A proposta combina redução de preço (PRO/PREMIUM) com aumento de limite, pressionando margem na direção desfavorável, mas sem tarifa real de R2/Resend não há conta a fechar.

## 6. Risco de uso excessivo

Confirmado: não existe `PlanLimit` agregado de armazenamento total por organização — só contagem (imóveis, fotos por imóvel). Se os limites propostos forem ativados, o pior caso de armazenamento por organização PREMIUM dobra (32.000 → 60.000 fotos). Recomendação já registrada na Fase 121/124: considerar um limite agregado de armazenamento antes de ativar a proposta.

## 7. Inconsistências de permissões

**Nenhuma nova encontrada.** A única inconsistência real já identificada (limite de usuários não revalidado na aceitação) não é uma inconsistência de permissão — é uma lacuna de enforcement de limite, já classificada corretamente em `docs/tecnico/fase-124-comercializacao/12-DECISOES-PENDENTES.md`.

## Conclusão

Nenhum dado novo de custo foi obtido (não deveria ser, dado a restrição desta fase). A avaliação de sustentabilidade permanece "não determinável sem tarifa real" — a mesma lacuna identificada desde a Fase 121, consistentemente não preenchida por suposição em nenhuma fase.
