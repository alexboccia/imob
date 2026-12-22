import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getCurrentOrganizationId } from "@/lib/tenant-context";

// Models cujas linhas pertencem a exatamente uma organização. TODO call site
// que consulta esses models DEVE passar organizationId explicitamente no
// where/data (veja @/lib/tenant.ts + os call sites em src/app/**) — esse é
// o mecanismo real de isolamento, não opcional.
//
// O fallback via AsyncLocalStorage (withOrganization/getCurrentOrganizationId
// em @/lib/tenant-context) NÃO é confiável neste projeto: testado e
// confirmado que o contexto se perde mesmo em creates simples de uma única
// operação (não só em queries com include relacional) — provavelmente
// relacionado a como o driver adapter/pool do pg agenda as continuações
// internas do Prisma. Por isso o fallback nunca deve ser a única fonte de
// organizationId; ele só evita reescrever tudo com "as never" e ainda serve
// pra lançar um erro alto (em vez de vazar dado) se algum call site futuro
// esquecer de passar organizationId explicitamente.
const TENANT_SCOPED_MODELS = new Set([
  "Person",
  "PersonPreference",
  "PropertyInterest",
  "PropertyInterestStageHistory",
  "Property",
  "Media",
  "PropertyStatusHistory",
  "Interaction",
  "ScheduledActivity",
  "Deal",
  "PortalListing",
  // Fase 148 — Central de Integrações Imobiliárias. IntegrationLog entra
  // normalmente (organizationId sempre conhecido antes de logar).
  // OrganizationIntegration FICA DE FORA de propósito — mesma exceção de
  // InviteToken/PasswordResetToken/PropertyValidationBatch (ver Fase 145
  // logo acima): a rota pública do feed só tem o token em mãos, e é
  // exatamente a consulta por feedTokenHash — sem organizationId ainda,
  // porque descobrir a organização É o que essa consulta faz — que
  // revela a quem ele pertence. Todo outro call site real
  // (src/lib/integracoes/*, Central de Integrações) já conhece o
  // organizationId e passa explicitamente mesmo assim.
  "IntegrationLog",
  "FeatureOption",
  "PropertyTypeOption",
  "OrganizationSettings",
  "OrganizationBranding",
  "ActivityLog",
  "Notification",
  "AiUsage",
  "BillingEvent",
  "Subscription",
  "Invoice",
  "OrganizationLimitOverride",
  // Fase 24 — captação pública com identidade ambígua. Contém PII
  // (nome, e-mail, telefone, mensagem) e pertence a exatamente uma
  // organização: entra na guarda como todo o resto.
  "LeadCapture",
  // Fase 42 — locais próximos declarados no imóvel. Tem organizationId
  // próprio (como Media) e entra na guarda pelo mesmo motivo: toda
  // leitura e escrita deve declarar o tenant.
  "NearbyPlace",
  // Fase 122-A (AUD-121-001) — estes 6 models têm organizationId próprio
  // e são dados de tenant comuns (empreendimentos, eventos de analytics,
  // ofertas/participantes/pagamentos de negociação, materiais de
  // apresentação), mas tinham ficado fora da guarda por omissão, não por
  // decisão: todo call site real auditado já passava organizationId
  // explicitamente, então entrar na lista não muda nenhum comportamento
  // hoje — só adiciona a mesma rede de segurança fail-closed que os
  // demais 24 models já têm. Os models exclusivos de plataforma
  // (PlatformOperator, PlatformAuditLog, PlatformSettings,
  // PlatformStorageCleanupTask) permanecem DE FORA desta lista por
  // desenho — são cross-tenant por natureza, acessados via
  // prismaPlatform (que deriva do client SEM esta extensão).
  "Development",
  "PropertyAnalyticsEvent",
  "PropertyInterestOffer",
  "PropertyInterestParticipant",
  "PropertyInterestParticipantPayment",
  "PropertyPresentationMaterial",
  // Fase 145 — solicitações de validação de imóveis. PropertyValidationBatch
  // FICA DE FORA de propósito — mesma exceção de InviteToken/
  // PasswordResetToken/SignupToken/PlatformPasswordResetToken (nenhum
  // dos quatro está nesta lista, pelo mesmo motivo: a página pública do
  // proprietário só tem o token em mãos, e é exatamente a consulta por
  // tokenHash — sem organizationId ainda, porque descobrir a organização
  // É o que essa consulta faz — que revela a quem ele pertence. Todo
  // call site real (src/lib/validacao-imovel/token.ts) já filtra por
  // tokenHash único mesmo assim. PropertyValidationRequest ENTRA
  // normalmente: a essa altura o batch já foi verificado e o
  // organizationId já é conhecido.
  "PropertyValidationRequest",
]);

const WHERE_OPERATIONS = new Set([
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "findUnique",
  "findUniqueOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
]);

function temOrganizationId(valor: unknown): boolean {
  return typeof valor === "object" && valor !== null && "organizationId" in valor;
}

function resolverOrganizationId(model: string, operation: string): string {
  const organizationId = getCurrentOrganizationId();
  if (!organizationId) {
    throw new Error(
      `Consulta em ${model}.${operation} sem organizationId explícito e fora de um ` +
        `contexto withOrganization() — passe organizationId no where/data ou envolva ` +
        `a chamada em withOrganization(organizationId, ...).`
    );
  }
  return organizationId;
}

function buildPrismaClients() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const base = new PrismaClient({ adapter });

  const scoped = base.$extends({
    name: "tenant-scoping",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || !TENANT_SCOPED_MODELS.has(model)) {
            return query(args);
          }

          const scopedArgs = { ...(args as Record<string, unknown>) };

          if (WHERE_OPERATIONS.has(operation)) {
            const where = scopedArgs.where as object | undefined;
            if (!temOrganizationId(where)) {
              const organizationId = resolverOrganizationId(model, operation);
              scopedArgs.where = { ...where, organizationId };
            }
          }

          if (operation === "create") {
            const data = scopedArgs.data as object | undefined;
            if (!temOrganizationId(data)) {
              const organizationId = resolverOrganizationId(model, operation);
              scopedArgs.data = { ...data, organizationId };
            }
          }

          if (operation === "createMany") {
            const data = scopedArgs.data;
            if (Array.isArray(data)) {
              if (!data.every(temOrganizationId)) {
                const organizationId = resolverOrganizationId(model, operation);
                scopedArgs.data = data.map((item) => ({ ...item, organizationId }));
              }
            } else if (!temOrganizationId(data)) {
              const organizationId = resolverOrganizationId(model, operation);
              scopedArgs.data = { ...(data as object | undefined), organizationId };
            }
          }

          if (operation === "upsert") {
            const where = scopedArgs.where as object | undefined;
            const create = scopedArgs.create as object | undefined;
            if (!temOrganizationId(where) || !temOrganizationId(create)) {
              const organizationId = resolverOrganizationId(model, operation);
              scopedArgs.where = { ...where, organizationId };
              scopedArgs.create = { ...create, organizationId };
            }
          }

          return query(scopedArgs as never);
        },
      },
    },
  });

  return { base, scoped };
}

type ScopedPrismaClient = ReturnType<typeof buildPrismaClients>["scoped"];
type BasePrismaClient = ReturnType<typeof buildPrismaClients>["base"];

const globalForPrisma = globalThis as unknown as {
  prisma: ScopedPrismaClient | undefined;
  prismaPlatform: BasePrismaClient | undefined;
};

const clients =
  globalForPrisma.prisma && globalForPrisma.prismaPlatform
    ? { scoped: globalForPrisma.prisma, base: globalForPrisma.prismaPlatform }
    : buildPrismaClients();

export const prisma = clients.scoped;

// Via de escape cross-tenant explícita — deriva do MESMO client base (mesmo
// adapter/pool de conexão) que `prisma`, nunca instancia um segundo
// PrismaPg (isso dobraria o pool contra o Postgres/Neon por nada).
// Só deve ser importado dentro de src/app/platform/** ou
// src/lib/platform/**, e só depois de requirePlatformOperator() já ter
// validado a sessão — não é um atalho geral, é a única via cross-tenant
// prevista pra consultas que genuinamente precisam ignorar o escopo de
// organização (ex: contagem global de um model tenant-scoped). Toda
// consulta a um model NÃO tenant-scoped (Organization, Plan, User,
// OrganizationMember...) ou com organizationId explícito no where/data já
// funciona com o `prisma` normal, sem precisar disto. Ver plano em
// /Users/alexboccia/.claude/plans/glittery-noodling-harp.md, decisão #4.
export const prismaPlatform = clients.base;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = clients.scoped;
  globalForPrisma.prismaPlatform = clients.base;
}
