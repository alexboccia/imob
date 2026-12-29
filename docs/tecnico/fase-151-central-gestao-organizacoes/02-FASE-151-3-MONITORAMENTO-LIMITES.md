# Fase 151.3 — Monitoramento dos limites dos planos

## Escopo entregue

- **`src/lib/platform/utilizacao-plano.ts`** (novo, puro, sem Prisma):
  `calcularPercentualUtilizacao`, `corUtilizacao` (4 faixas do brief:
  verde <70%, amarelo 70–<90%, laranja 90–<100%, vermelho ≥100%) e
  `corUtilizacaoLimiteMaisCritico` (pior percentual entre vários pares
  total/limite, usado na listagem).
- **`BarraUtilizacao`** (novo componente, `src/components/admin/
  platform/`): barra de progresso colorida, reaproveitada na aba
  Utilização da ficha individual.
- **Aba Utilização** (`[id]/tabs/UtilizacaoTab.tsx`): usuários, imóveis e
  clientes CRM agora com barra colorida, sobre os MESMOS limites já
  resolvidos por `resolverEntitlementsOrganizacao` (Fase P.9) — nenhum
  segundo cálculo de limite. Fotos por imóvel continua sem barra (é um
  teto por upload, não um total acumulado — não existe "percentual" com
  sentido aí).
- **Armazenamento**: card dedicado, explicitamente "Indisponível", com
  explicação do motivo (ver seção 3).
- **Listagem de organizações** (`/platform/organizations`): nova coluna/
  badge "Limite do plano" (tabela e cards), calculada a partir de dados
  **já carregados na mesma consulta paginada** da Fase 151.1
  (`_count`, `plan.planLimits`, `limitOverrides`) — zero consulta
  adicional por organização, zero N+1.

## 1. Alertas visuais, nunca uma regra de bloqueio nova

Confirmado por leitura de código: `verificarLimiteImoveis`,
`verificarLimiteUsuarios` e `verificarLimiteFotos`
(`src/lib/entitlements.ts`) continuam sendo a única fonte de verdade
sobre o que é permitido. Nada nesta subfase altera esses bloqueios —
`BarraUtilizacao`/`corUtilizacaoLimiteMaisCritico` só leem os mesmos
números (`entitlements.limites.*`, `limiteEfetivoDoCatalogo`) e os
representam visualmente.

## 2. Planos ilimitados, Demo e exceções

- `limite === null` (plano ilimitado OU feature sem linha em `PlanLimit`)
  nunca vira "0%" — `calcularPercentualUtilizacao` devolve `null`
  explicitamente, e a UI mostra "ilimitado", nunca uma barra inventada.
- Override por organização (`OrganizationLimitOverride`) tem prioridade
  sobre o plano, reaproveitando `limiteEfetivoDoCatalogo`
  (`entitlements.ts`) — mesma regra de sempre, nunca duplicada.
- Organizações Demo não têm tratamento especial aqui: o monitoramento é
  operacional (uso real vs. limite real), não financeiro — a regra de
  "nunca contar Demo como receita" (Fase 150/151.1) não se aplica a
  "quantos imóveis esta organização tem cadastrados".
- Total pode ultrapassar o limite (ex: override comercial que reduziu o
  limite depois que a organização já tinha mais registros) — o
  percentual sobe acima de 100% normalmente, a barra visual é limitada a
  100% de largura (`Math.min(percentual, 100)`), mas o número exibido ao
  lado mostra o percentual real (ex: "120%").

## 3. Armazenamento — por que "indisponível", não estimado

Confirmado por leitura do schema: `Media` não tem nenhuma coluna de
tamanho de arquivo (`sizeBytes` ou equivalente não existe). Não há hoje
nenhuma forma de saber quantos bytes uma organização usa no Cloudflare
R2 sem **varrer o bucket inteiro via API do R2** — o que o brief proíbe
explicitamente fazer "a cada abertura da página" (seção 11,
"performance e custos").

Duas alternativas descartadas por inventar dado:

- Estimar pelo número de fotos × um tamanho médio: seria um número
  fabricado, não uma medição — o brief pede explicitamente para não
  fazer isso ("Não invente valores estimados como se fossem medições
  reais").
- Cachear uma varredura periódica do R2: viável tecnicamente, mas exige
  um worker/job novo (custo de infraestrutura adicional) fora do escopo
  desta subfase — fica registrado como pendência.

A solução correta de longo prazo (gravar o tamanho do arquivo no
`Media` no momento do upload, já que o buffer já passa pela mão do
servidor em `property-image-processar.ts`/`hero-image-processar.ts`)
exigiria uma migration aditiva (`Media.sizeBytes Int?`) e alterar os
fluxos de upload — fora do escopo read-only desta subfase. Documentado
como pendência explícita.

## 4. Listagem — "identificar organizações próximas dos limites"

O brief pede "permita identificar organizações próximas dos limites do
plano contratado" e também "permita filtrar organizações pelo
progresso" (esta segunda frase está na seção de onboarding, 151.4, mas
o espírito se aplica aqui também).

**Implementado**: badge visível por organização na página atual da
listagem (tabela e cards), sem custo extra de consulta.

**Não implementado nesta subfase**: um filtro que busque, em TODAS as
organizações do banco (não só a página atual), aquelas perto do limite.
Isso exigiria computar o percentual de uso para cada organização antes
de paginar/ordenar — ou uma consulta agregada cara a cada carregamento,
ou uma tabela/cache materializado atualizado em background (infra
nova). Nenhuma das duas é compatível com "não execute varreduras
completas a cada carregamento" nem com "não aumente os custos de
infraestrutura" (seção 11 do brief) sem introduzir algo novo — fica
registrado como pendência explícita, a ser resolvido com um mecanismo de
cache dedicado numa fase futura, não com uma consulta N+1 disfarçada.

## 5. Testes e qualidade

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- Testes novos (`src/lib/platform/utilizacao-plano.test.ts`, 8 testes):
  limite `null` nunca vira 0%, faixas de cor exatas do brief, limite 0
  sem divisão por zero, total acima do limite (override/exceção) sobe
  acima de 100%, pior percentual entre múltiplas features,
  `null`/ilimitado nunca sinaliza.
- Suíte completa: **4200/4200 testes passando** (8 novos).
- `next build`: concluído sem erros.

## 6. Limitações e pendências (explícitas)

- Armazenamento por organização: indisponível por falta de métrica
  confiável (ver seção 3) — não é um bug, é a ausência de dado honesta.
- Filtro global "organizações perto do limite" entre todas as páginas:
  não implementado, precisa de um mecanismo de cache/agregação dedicado
  (ver seção 4).
- Confirmação visual interativa: não realizada por mim — mesma razão já
  registrada nas Fases 150.1/151.1/151.2, não solicito nem uso
  credenciais do Platform Admin. Roteiro: abrir a ficha de uma
  organização com imóveis próximos do limite do plano e confirmar a cor
  da barra; conferir na listagem que a mesma organização aparece com o
  badge "Limite do plano" coerente com a ficha.
