# 10 — Onboarding e comercialização

## Criação de organização — dois caminhos reais

1. **Self-service público** (`/cadastro`): pessoa informa nome da imobiliária/responsável/e-mail → `SignupToken` → e-mail com link de confirmação → organização só nasce quando o link é confirmado (`bootstrapOrganizacao`, vínculo `ACTIVE` porque a posse do e-mail já foi provada). Rate limiting por IP/e-mail.
2. **Super Admin** (`/platform/organizations/nova`): Super Admin escolhe o plano em formulário; vínculo nasce `INVITED` (responsável ainda precisa confirmar posse do e-mail via convite).

Ambos compartilham `src/lib/bootstrap-organizacao.ts` — extração deliberada para evitar duplicar regras de trial/visibilidade/papel OWNER.

## Escolha de plano

Self-service: plano fixo (`CODIGO_PLANO_SELF_SERVICE = "STARTER"`) — usuário não escolhe. Super Admin: escolhe `planId` validado contra `Plan.active`. Trial sempre calculado no servidor a partir de `Plan.trialDays`, nunca vindo de formulário.

## Primeiro admin/acesso

Papel OWNER sempre derivado no servidor, nunca de formulário. Nenhum caminho usa senha temporária em texto claro — identidades novas recebem hash de UUID aleatório + `active:false`; a barreira real é esse campo. Primeiro acesso via `/app/convite/[token]` (Super Admin) ou diretamente no fluxo de confirmação (self-service).

## Configuração inicial

Feita depois da criação em `/app/configuracoes`, sem wizard bloqueante — tratada como passo opcional de "Primeiros Passos" (`src/lib/onboarding.ts`), nunca obrigatório para operar.

## Cadastro de corretores

`convidarUsuario`: exige papel OWNER/ADMIN; checa `verificarLimiteUsuarios` antes de criar convite — se o limite do plano for atingido, lança erro explícito ("Desative um usuário ou faça upgrade de plano"). **Observação de produto**: a mensagem sugere upgrade, mas não existe upgrade self-service — a resolução real depende de contato comercial.

## Cadastro de imóveis/clientes

Sem wizard bloqueante. Checklist de onboarding não-bloqueante na Home (`PrimeirosPassos`), com estado derivado de fatos do banco (nunca persistido como "step") — passo de "convidar equipe" só aparece se o limite de usuários do plano permitir mais de 1 (comentário explícito: "um passo que não dá para concluir não é orientação, é armadilha").

## Upgrade/downgrade de plano

**Confirmado: só Super Admin**, via `alterarPlano`, com guard de downgrade (recusa se uso atual excede o novo limite). Tela `/app/assinatura` é deliberadamente só informativa — o próprio código declara: "não existe contratação dentro do produto ainda... a contratação ainda é feita com o nosso time."

## Suspensão/cancelamento

**Só Super Admin** — `suspenderOrganization`/`ativarOrganization` (bloqueiam acesso sem apagar dados) e `deletarOrganization` (exclusão definitiva). Nenhum fluxo de autoatendimento para o cliente se suspender/cancelar.

## Cobrança recorrente

**Confirmado: ausente.** Zero referência a Stripe ou qualquer gateway de pagamento em todo o repositório. Modelos `Subscription`/`Invoice`/`Payment`/`BillingEvent` existem só para controle manual de trial/plano pelo Super Admin (AUD-121-017).

## Resumo da jornada real

| Etapa | Existe? | Observação |
|---|---|---|
| Contratação/solicitação de acesso | Sim | Self-service ou via comercial+Super Admin |
| Criação da organização | Sim | Dois caminhos, lógica compartilhada |
| Escolha do plano | Parcial | Self-service é fixo (STARTER); Super Admin escolhe |
| Criação do administrador | Sim | Sem senha temporária em texto claro |
| Primeiro acesso | Sim | Convite ou confirmação de e-mail |
| Configuração inicial | Sim | Opcional, não bloqueante |
| Cadastro de corretores | Sim | Limitado pelo plano, sem upgrade self-service |
| Cadastro de imóveis/clientes | Sim | Sem wizard bloqueante |
| Uso do CRM | Sim | Módulo mais maduro do sistema |
| Upgrade/downgrade | Não (self-service) | Só Super Admin |
| Suspensão/cancelamento | Não (self-service) | Só Super Admin |
| Cobrança recorrente | Não | Ausente — processo manual |

Esta jornada é consistente com um modelo de **vendas assistidas**, não de SaaS self-service completo — decisão de negócio a reconhecer explicitamente para o lançamento, não um defeito de implementação.
