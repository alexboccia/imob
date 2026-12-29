import { notFound } from "next/navigation";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import {
  FEATURE_PROPERTIES,
  FEATURE_USERS,
  FEATURE_PHOTOS_PER_PROPERTY,
  FEATURE_CRM_CLIENTS,
  resolverEntitlementsOrganizacao,
  resolverEstadoAcessoOrganizacao,
} from "@/lib/entitlements";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { resolverOnboarding } from "@/lib/platform/onboarding";
import { buscarRelatorioFaturas } from "@/lib/billing/dashboard-financeiro";
import { suspenderOrganization, ativarOrganization } from "./actions";
import { DeletarOrganizationForm } from "./DeletarOrganizationForm";
import { TabsNav, abaValida } from "./TabsNav";
import { VisaoGeralTab } from "./tabs/VisaoGeralTab";
import { DadosCadastraisTab } from "./tabs/DadosCadastraisTab";
import { FinanceiroTab } from "./tabs/FinanceiroTab";
import { UtilizacaoTab } from "./tabs/UtilizacaoTab";
import { ModulosTab } from "./tabs/ModulosTab";
import { UsuariosTab } from "./tabs/UsuariosTab";
import { DominiosTab } from "./tabs/DominiosTab";
import { IntegracoesTab } from "./tabs/IntegracoesTab";
import { AuditoriaTab } from "./tabs/AuditoriaTab";

// Fase 151.2 — reestrutura a ficha individual em abas, preservando
// 1:1 todas as consultas e componentes já existentes (AlterarPlanoForm,
// CobrancaForm, OverridesForm, DominioLinha, EmailDomainSection,
// ReenviarConviteForm, AdicionarDominioForm, DeletarOrganizationForm,
// resolverOnboarding, resolverEntitlementsOrganizacao,
// resolverEstadoAcessoOrganizacao) — nenhuma regra de negócio nova,
// nenhuma migration. Cada aba só RENDERIZA uma fatia dos mesmos dados
// que esta página já buscava antes da Fase 151.2.
export default async function OrganizationDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePlatformOperator();
  const { id } = await params;
  const { tab } = await searchParams;
  const aba = abaValida(tab);

  // Busca a Organization ANTES do resto — resolverEntitlementsOrganizacao/
  // resolverEstadoAcessoOrganizacao usam findUniqueOrThrow internamente
  // (src/lib/entitlements.ts), então rodar tudo num único Promise.all faria
  // uma organização já apagada (ex: logo após excluí-la, ver
  // deletarOrganization) estourar 500 em vez do 404 esperado abaixo.
  const organization = await prisma.organization.findUnique({
    where: { id },
    include: {
      plan: {
        include: {
          planModules: { include: { module: true } },
          planLimits: true,
        },
      },
      limitOverrides: true,
      members: {
        include: { user: true },
        orderBy: { createdAt: "asc" },
      },
      settings: true,
    },
  });
  if (!organization) notFound();

  // Organization não é tenant-scoped (consulta direto via `prisma`). As
  // contagens abaixo são em models tenant-scoped (Property/Person;
  // OrganizationMember não é tenant-scoped mas filtra por organizationId
  // mesmo assim por clareza) — como o `where` já inclui organizationId
  // explícito, a extension de tenant-scoping não interfere, sem precisar
  // de withOrganization() nem bypass.
  const [
    propertiesCount,
    activeMembersCount,
    personCount,
    planos,
    entitlements,
    estadoAcesso,
    dominios,
    emailDomain,
    onboarding,
    etapasManuais,
    integracoes,
    auditLogs,
  ] = await Promise.all([
    prisma.property.count({
      where: { organizationId: id, status: { in: ["DRAFT", "AVAILABLE", "RESERVED"] } },
    }),
    prisma.organizationMember.count({ where: { organizationId: id, status: "ACTIVE" } }),
    prisma.person.count({ where: { organizationId: id } }),
    prisma.plan.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    resolverEntitlementsOrganizacao(id),
    resolverEstadoAcessoOrganizacao(id),
    prisma.organizationDomain.findMany({ where: { organizationId: id }, orderBy: { createdAt: "asc" } }),
    prisma.organizationEmailDomain.findUnique({ where: { organizationId: id } }),
    resolverOnboarding(id),
    prisma.onboardingManualStep.findMany({ where: { organizationId: id } }),
    prisma.organizationIntegration.findMany({
      where: { organizationId: id },
      // feedTokenHash nunca selecionado — Platform Admin não precisa (e
      // não deve) ver nem o hash da credencial do feed.
      select: {
        id: true,
        provider: true,
        enabled: true,
        autoPublish: true,
        creci: true,
        contactName: true,
        contactEmail: true,
        contactPhone: true,
      },
      orderBy: { provider: "asc" },
    }),
    prisma.platformAuditLog.findMany({
      where: { organizationId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { platformOperator: { select: { name: true } } },
    }),
  ]);

  // Assinatura mais recente da organização, de QUALQUER status — antes
  // só era buscada para organizações em trial (única escrita que
  // existia). A área de Cobrança abaixo é o primeiro writer para planos
  // pagos (ver atualizarCobranca em ./actions), então esta busca
  // precisa valer pra toda organização, não só isTrial.
  const assinaturaAtual = await prisma.subscription.findFirst({
    where: { organizationId: id },
    orderBy: { createdAt: "desc" },
  });

  // Fase 151.2 (Financeiro) — reaproveita a camada de leitura da Central
  // Financeira (Fase 150), nunca um segundo motor de cobrança. Para uma
  // organização Demo, isto retorna vazio de propósito (mesma regra fixa
  // de nunca misturar Demo em dados financeiros) — não é bug, é exibido
  // como tal na aba.
  const faturas = await buscarRelatorioFaturas({ organizationId: id });

  type Feature = "PROPERTIES" | "PHOTOS_PER_PROPERTY" | "USERS" | "CRM_CLIENTS";
  const FEATURES: Feature[] = [FEATURE_PROPERTIES, FEATURE_PHOTOS_PER_PROPERTY, FEATURE_USERS, FEATURE_CRM_CLIENTS];
  const overridesAtuais = Object.fromEntries(
    FEATURES.map((feature) => {
      const linha = organization.limitOverrides.find((o) => o.feature === feature);
      if (!linha) return [feature, { modo: "PADRAO" as const, valor: null }];
      if (linha.limit === null) return [feature, { modo: "ILIMITADO" as const, valor: null }];
      return [feature, { modo: "PERSONALIZADO" as const, valor: linha.limit }];
    })
  ) as Record<Feature, { modo: "PADRAO" | "ILIMITADO" | "PERSONALIZADO"; valor: number | null }>;

  const convitePendente = organization.members.find(
    (membro) => membro.role === "OWNER" && membro.status === "INVITED"
  );

  const agora = new Date();
  const diasRestantesTrial =
    organization.plan.isTrial && assinaturaAtual?.currentPeriodEnd != null
      ? Math.ceil((assinaturaAtual.currentPeriodEnd.getTime() - agora.getTime()) / (24 * 60 * 60 * 1000))
      : null;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold">{organization.name}</h1>
          {organization.isDemo && <Badge variant="secondary">Demo</Badge>}
          {organization.active ? (
            <Badge className="bg-green-600 text-white">Ativa</Badge>
          ) : (
            <Badge variant="destructive">Suspensa</Badge>
          )}
          {estadoAcesso.bloqueado && estadoAcesso.motivo === "TRIAL_EXPIRADO" && (
            <Badge variant="destructive">Trial expirado</Badge>
          )}
          {organization.plan.isTrial && !estadoAcesso.bloqueado && (
            <Badge variant="secondary">Em trial</Badge>
          )}
          {organization.active ? (
            <form
              action={async () => {
                "use server";
                await suspenderOrganization(organization.id);
              }}
            >
              <Button type="submit" variant="destructive" size="sm">
                Suspender
              </Button>
            </form>
          ) : (
            <form
              action={async () => {
                "use server";
                await ativarOrganization(organization.id);
              }}
            >
              <Button type="submit" size="sm">
                Ativar
              </Button>
            </form>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {organization.slug} · criada em {organization.createdAt.toLocaleDateString("pt-BR")}
        </p>
      </div>

      <TabsNav organizationId={organization.id} abaAtual={aba} />

      {aba === "visao-geral" && (
        <VisaoGeralTab
          organization={organization}
          entitlements={entitlements}
          estadoAcesso={estadoAcesso}
          assinaturaAtual={assinaturaAtual}
          onboarding={onboarding}
          diasRestantesTrial={diasRestantesTrial}
          temDominioPendente={dominios.some((d) => d.status === "PENDING")}
          temDominioCustomCadastrado={dominios.some((d) => d.type === "CUSTOM")}
          etapaTreinamento={etapasManuais.find((e) => e.chave === "treinamento_cliente") ?? null}
          etapaImplantacao={etapasManuais.find((e) => e.chave === "implantacao_concluida") ?? null}
          etapaDominio={etapasManuais.find((e) => e.chave === "dominio_personalizado") ?? null}
        />
      )}
      {aba === "dados-cadastrais" && <DadosCadastraisTab organization={organization} />}
      {aba === "financeiro" && (
        <FinanceiroTab
          organizationId={organization.id}
          planoAtualId={organization.planId}
          planos={planos}
          entitlements={entitlements}
          isDemo={organization.isDemo}
          assinaturaAtual={assinaturaAtual}
          organizationCreatedAtISO={organization.createdAt.toISOString()}
          planoIsTrial={organization.plan.isTrial}
          diasRestantesTrial={diasRestantesTrial}
          estadoAcesso={estadoAcesso}
          faturas={faturas}
          overridesAtuais={overridesAtuais}
          precoOverrideAtualCents={organization.priceMonthlyCentsOverride}
        />
      )}
      {aba === "utilizacao" && (
        <UtilizacaoTab
          entitlements={entitlements}
          activeMembersCount={activeMembersCount}
          propertiesCount={propertiesCount}
          personCount={personCount}
        />
      )}
      {aba === "modulos" && <ModulosTab organization={organization} />}
      {aba === "usuarios" && (
        <UsuariosTab organization={organization} convitePendente={convitePendente} />
      )}
      {aba === "dominios" && (
        <DominiosTab organizationId={organization.id} dominios={dominios} emailDomain={emailDomain} />
      )}
      {aba === "integracoes" && <IntegracoesTab integracoes={integracoes} />}
      {aba === "auditoria" && <AuditoriaTab organizationId={organization.id} logs={auditLogs} />}

      {/* Sempre visível, independente da aba — ação destrutiva não deve
          ficar escondida atrás de um clique a mais do que já exige. */}
      <div className="rounded-md border border-destructive p-4">
        <h2 className="mb-3 text-sm font-medium text-destructive">Zona de risco</h2>
        <DeletarOrganizationForm organizationId={organization.id} slug={organization.slug} />
      </div>
    </div>
  );
}
