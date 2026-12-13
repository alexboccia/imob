# 03 — Planos e limites

## Preços e limites propostos — não ativados

Confirmado: `src/lib/plan-catalog.ts` continua com os valores reais vigentes (BASICO R$99/PRO R$249/PREMIUM R$499, limites 50/250/1000 imóveis etc. — ver Fase 122 `05-PLANOS-COMERCIAIS.md`), não os propostos (R$99/199/349, 150/500/1500). Nenhum valor foi alterado nesta fase.

## CRM e Pipeline — preservação confirmada

Revalidado nesta fase (suíte completa, 3824 testes): BASICO mantém CRM, nunca ganhou Pipeline de volta; PRO/PREMIUM mantêm os dois. Nenhuma regressão na separação feita na Fase 122.

## Auditoria de limites de utilização

### Criação, edição, upload — backend confirmado

`verificarLimiteImoveis`, `verificarLimiteFotos`, `verificarLimiteUsuarios` chamados nas Server Actions de criação (`imoveis/actions.ts`, `usuarios/actions.ts`) — nenhuma validação só de interface.

### Importação

**Investigado e confirmado ausente**: não existe nenhuma funcionalidade de importação em massa (CSV ou similar) para imóveis ou clientes em todo o projeto (`grep` por padrões de import/bulk/createMany em `src/app/app` não encontra nenhuma rota de importação). **Não há risco de bypass de limite por importação, porque a funcionalidade não existe.**

### Concorrência — achado real

1. **CRM_CLIENTS**: já protegido desde antes desta fase por `pg_advisory_xact_lock` (`clientes/actions.ts`) — count e create na mesma transação travada, sem corrida possível.
2. **PROPERTIES/USERS**: o próprio código já documentava essa lacuna como conhecida ("fragilidade pré-existente documentada, não corrigida" — comentário em `clientes/actions.ts`). Investigado nesta fase com mais profundidade:
   - Para **USERS**, a investigação revelou que o mecanismo de contagem (`contarUsoAtual` conta só vínculos `ACTIVE`) torna a corrida de criação de convite **irrelevante na prática** — convidar não eleva a contagem que o próprio convite verifica, então dois convites concorrentes nunca disputam o mesmo limite entre si. Uma tentativa inicial de aplicar o mesmo padrão de lock do CRM_CLIENTS foi revertida depois de confirmar, com teste, que não fechava nenhuma corrida real (ver `tests/integration/convite-membro.test.ts`, histórico desta fase).
   - A investigação revelou, em vez disso, um **achado mais significativo e real**: `definirSenhaConvite` (o passo de ACEITAÇÃO do convite, que de fato eleva o vínculo para `ACTIVE`) **nunca chama `verificarLimiteUsuarios`**. Uma organização no limite pode convidar livremente várias pessoas (convites nunca contam), e se todas aceitarem, o número de usuários ATIVOS pode superar o limite do plano — sem nenhuma concorrência envolvida, só pela sequência normal convite→aceite. **Comprovado por teste** (`tests/integration/convite-membro.test.ts`, "GAP CONHECIDO: aceitar convites além do limite de usuários do plano não é bloqueado"): limite 2, 3 convites aceitos, resultado final 4 usuários ativos.
   - Para **PROPERTIES**, a mesma classe de problema (count-then-create sem lock) permanece como lacuna de concorrência genuína, mas de impacto prático bem menor que a de USERS: criar um imóvel não tem uma etapa de "aceitação" separada, então o pior caso é N-1 imóveis extras temporários sob concorrência real simultânea (duas requisições no exato mesmo instante), não uma sequência normal de uso.

### Por que o achado de USERS não foi corrigido nesta fase

Corrigir exige uma decisão de produto que esta fase não está autorizada a tomar unilateralmente: **o que deve acontecer quando alguém com um convite válido tenta aceitar e a organização já está no limite?** Recusar a ativação deixaria a pessoa convidada sem acesso apesar de ter um link válido — uma experiência ruim sem aviso prévio a ela. Avisar o administrador e permitir mesmo assim é outra opção. Impedir o convite de ultrapassar quando ele é criado (mudar a semântica de "ACTIVE" para "ACTIVE + INVITED" na contagem) é uma terceira. Nenhuma foi aprovada. Registrada em `12-DECISOES-PENDENTES.md`.

## Dados existentes acima do limite — nenhuma exclusão

Confirmado: nenhum mecanismo do produto exclui dados para adequá-los a um limite (nem ao mudar de plano — o guard de downgrade só **recusa a troca**, nunca apaga nada, ver Fase 121/122). Nenhuma organização existente foi bloqueada por regra nova nesta fase.

## Testes

Downgrade guard: 2 testes novos (`platform-plans.test.ts`, "AI2"/"AI3") provam o bloqueio também por USERS e CRM_CLIENTS, não só por PROPERTIES (cobertura anterior só exercitava um dos três). Suíte completa de planos: 39/39 aprovados.
