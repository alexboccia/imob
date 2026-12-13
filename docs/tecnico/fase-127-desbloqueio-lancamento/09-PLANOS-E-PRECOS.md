# 09 — Planos e preços

## Reaproveitamento de evidência

Base: `docs/tecnico/fase-122-correcoes/05-PLANOS-COMERCIAIS.md`, `docs/tecnico/fase-124-comercializacao/03-PLANOS-E-LIMITES.md`, `docs/tecnico/fase-125-homologacao-operacional/03-PLANOS-E-CUSTOS.md` — nenhuma reanálise desde o zero.

## O que está tecnicamente preparado

- `src/lib/plan-catalog.ts` — fonte única, suporta qualquer combinação de preço/limite/módulo sem duplicação (confirmado consolidado uma terceira vez na Fase 126, com `bootstrap-starter-p9.ts`).
- Backend de enforcement (`verificarLimiteImoveis`/`Usuarios`/`Fotos`, CRM_CLIENTS com lock) — já aplica qualquer limite configurado, real ou proposto, sem alteração de código.
- Guard de downgrade — já testado para as 3 features configuráveis.

## O que está ativo hoje (valores reais, não a proposta)

| Plano | Preço | Imóveis | Fotos/imóvel | Usuários | Clientes CRM |
|---|---:|---:|---:|---:|---:|
| BASICO | R$99 | 50 | 10 | 1 | 500 |
| PRO | R$249 | 250 | 20 | 5 | 5.000 |
| PREMIUM | R$499 | 1.000 | 40 | 15 | Ilimitado |

## O que ainda precisa de aprovação

Os valores propostos (R$99/199/349; 150/500/1500 imóveis; 15/20/40 fotos; 3/8/20 usuários; 500/5.000/ilimitado clientes — este último já idêntico ao real) — **nenhum foi ativado**.

## Riscos de custo

A proposta combina **redução de preço** (PRO -R$50, PREMIUM -R$150) com **aumento de limite** (até 1.500 imóveis × 40 fotos = até 60.000 arquivos por organização PREMIUM, o dobro do pior caso atual) — pressiona margem na direção desfavorável, sem dado real de tarifa de provedor para confirmar se é sustentável (ver `10-CUSTOS-E-SUSTENTABILIDADE.md`).

## Limites que dependem de medições adicionais

Tamanho médio de foto pós-compressão (depende da validação visual humana, ainda pendente); tarifa real de R2 (armazenamento + egress) e Resend.

## Preservação confirmada

**CRM disponível no BASICO** — confirmado, `hasModule(organizationId, "crm")` continua habilitado para BASICO no catálogo real. **Pipeline disponível só em PRO e PREMIUM** — confirmado, gate duplo (`crm`+`pipeline`) intacto desde a Fase 122, módulo `"pipeline"` ausente do BASICO no catálogo.

## Nenhuma ativação nesta fase

Confirmado — `plan-catalog.ts` não foi alterado, nenhum valor comercial real mudou.
