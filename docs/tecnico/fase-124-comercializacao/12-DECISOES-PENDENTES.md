# 12 — Decisões comerciais pendentes

Cada item abaixo apresenta opções e uma recomendação fundamentada, **sem aplicar nenhuma automaticamente** — todas aguardam aprovação do proprietário/comercial.

## 1. Preços e limites finais dos planos

**Opções:**
- A) Manter os valores reais vigentes (R$99/249/499; 50/250/1000 imóveis).
- B) Adotar os valores propostos em estudo (R$99/199/349; 150/500/1500 imóveis) — nota: isso é uma **redução** de preço em PRO/PREMIUM combinada com **aumento** de limite, a direção que mais pressiona margem.
- C) Um terceiro conjunto, ainda não desenhado.

**Recomendação:** obter cotação real de custo de armazenamento/egress (ver `08-ESTUDO-CUSTOS.md`) antes de decidir entre A e B — a decisão tem impacto financeiro direto que esta fase não tem dados para avaliar com confiança.

## 2. Gating dos 5 módulos funcionais sem diferenciação comercial (leads, agenda, financeiro, relatorios, whatsapp)

**Opções:**
- A) Deixar como está — todos os planos (inclusive BASICO) continuam com acesso completo.
- B) Restringir algum deles a PRO/PREMIUM, como foi feito com o Pipeline.

**Recomendação:** opção A, por ora — nenhum desses teve o mesmo tipo de mandato explícito e repetido que o Pipeline teve nos briefings. Restringir sem mandato seria inventar uma regra comercial.

## 3. Os 4 módulos genuinamente decorativos (marketing, ia, integracoes, portais)

**Opções:**
- A) Remover do catálogo de módulos até que a feature correspondente exista.
- B) Manter como estão (decorativos, mas inofensivos — não geram nenhuma falsa expectativa na interface, só existem como dado no banco).

**Recomendação:** opção B é segura para o lançamento (nenhum risco de interface, confirmado em `04-INTERFACES-COMERCIAIS.md`); opção A é uma limpeza de dívida técnica que pode esperar uma fase sem pressão de lançamento.

## 4. Billing — provedor e regras

**Opções:** ver matriz completa em `07-BILLING.md`. Decisões necessárias: provedor, moeda/preços finais nele, política de inadimplência, trial, reembolso, direitos de assinaturas já ativas.

**Recomendação:** não é bloqueante para o lançamento inicial se o modelo de vendas assistidas (atual) for aceitável por mais um ciclo — a arquitetura já está pronta para quando a decisão vier.

## 5. Comissão — regra de cálculo completa

**Opções:**
- A) Manter como está: percentual configurável, só um atalho de UI, nunca aplicado automaticamente.
- B) Desenhar uma regra completa (split imobiliária/corretor, variação por tipo de negócio).

**Recomendação:** opção A para o lançamento — a infraestrutura atual já atende "comissão configurável por imobiliária" (diretriz do briefing) sem inventar uma regra financeira que ninguém pediu em detalhe.

## 6. Gap de limite de usuários na aceitação de convite

Ver `03-PLANOS-E-LIMITES.md` para o achado completo.

**Opções:**
- A) Bloquear a ativação quando o limite já foi atingido, com mensagem clara para a pessoa convidada entrar em contato com o administrador.
- B) Permitir a ativação mesmo acima do limite, mas avisar o administrador (ex.: banner "sua organização está acima do limite de usuários do plano").
- C) Impedir o CONVITE de ultrapassar o limite, contando INVITED + ACTIVE juntos (mudança na contagem, não na ativação).

**Recomendação:** opção C é a mais simples tecnicamente e evita a experiência ruim de A (alguém com link válido sendo recusado) — mas ainda é uma decisão de produto (muda o significado prático do limite: hoje ele permite "reservar" vagas com convites pendentes; com C, convites pendentes passariam a consumir a vaga mesmo antes do aceite).

## Nenhuma decisão foi aplicada automaticamente

Todas as opções acima permanecem como estão hoje no código — nenhuma foi escolhida ou implementada sem aprovação.
