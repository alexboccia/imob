import { prisma, prismaPlatform } from "@/lib/prisma";

export type StatusItemOnboarding = "PENDENTE" | "EM_ANDAMENTO" | "CONCLUIDO";

export type ItemOnboarding = {
  chave: string;
  label: string;
  status: StatusItemOnboarding;
  // Fase 151.4 — etapas não aplicáveis (hoje só as 3 ligadas a domínio
  // personalizado, quando a organização usa o subdomínio padrão e isso
  // foi marcado explicitamente) ficam fora do denominador do
  // percentual, nunca contadas como pendência. Todo item pré-existente
  // (Fase P.10) continua sempre aplicavel:true — comportamento idêntico
  // ao de antes desta fase.
  aplicavel: boolean;
  manual: boolean;
};

// Deliberadamente MAIS PERMISSIVO que "todo item do checklist precisa
// estar CONCLUIDO" (ver P.10.7.1) — domínio/e-mail próprios são
// OPCIONAIS: uma organização que nunca configurou nenhum dos dois está
// PRONTA mesmo assim (ela funciona plenamente pelo acesso padrão
// /{slug}/...). Só bloqueia quando algo foi CADASTRADO mas ficou pela
// metade (ex: domínio adicionado mas nunca chegou a ACTIVE) — nunca
// bloqueia por uma feature que a organização simplesmente não adotou.
export type PublicationStatus = "PRONTO" | "PENDENTE_OWNER" | "PENDENTE_DOMINIO" | "PENDENTE_EMAIL";

// Fase 151.4 — status GERAL de implantação do cliente, distinto de
// PublicationStatus (que só fala do site público) e também distinto dos
// status operacional (Organization.active) e financeiro (Subscription.
// status) — nomenclatura própria, sem colidir com nenhum dos dois
// (brief, seção 151.4: "adapte a nomenclatura... para evitar conflitos").
export type StatusImplantacao = "NAO_INICIADA" | "EM_ANDAMENTO" | "COM_PENDENCIAS" | "CONCLUIDA";

export type Onboarding = {
  itens: ItemOnboarding[];
  publicationStatus: PublicationStatus;
  statusImplantacao: StatusImplantacao;
  // Só entre etapas aplicáveis — ver ItemOnboarding.aplicavel.
  percentualConclusao: number;
};

export type DadosOnboarding = {
  organizacaoExiste: boolean;
  planoSelecionado: boolean;
  ownerExiste: boolean;
  ownerAtivo: boolean;
  brandingConfigurado: boolean;
  dominioCustomCadastrado: boolean;
  dominioCustomVerificado: boolean;
  dominioCustomAtivo: boolean;
  // Fase 151.4 — marcação manual explícita ("esta organização usa o
  // subdomínio padrão de propósito, não vai contratar domínio próprio").
  dominioNaoAplicavel: boolean;
  emailDomainCadastrado: boolean;
  emailDomainVerificado: boolean;
  // Fase 151.4.
  assinaturaConfigurada: boolean;
  primeirosImoveisCadastrados: boolean;
  treinamentoConcluidoEm: Date | null;
  implantacaoConcluidaEm: Date | null;
};

// Pura, sem I/O — toda a lógica de decisão do checklist/publication
// status vive aqui, separada da leitura do banco (resolverOnboarding
// abaixo), pra ser testável sem Postgres (ver P.10.11).
export function calcularOnboarding(dados: DadosOnboarding): Onboarding {
  let publicationStatus: PublicationStatus = "PRONTO";
  if (!dados.ownerAtivo) {
    publicationStatus = "PENDENTE_OWNER";
  } else if (dados.dominioCustomCadastrado && !dados.dominioCustomAtivo) {
    publicationStatus = "PENDENTE_DOMINIO";
  } else if (dados.emailDomainCadastrado && !dados.emailDomainVerificado) {
    publicationStatus = "PENDENTE_EMAIL";
  }

  // Domínio/DNS/verificado/HTTPS só são "não aplicáveis" quando a
  // organização NUNCA cadastrou um domínio custom E isso foi marcado
  // explicitamente (dominioNaoAplicavel) — cadastrado (mesmo incompleto)
  // é sempre aplicável, porque a organização claramente está tentando
  // usar a feature.
  const dominioAplicavel = dados.dominioCustomCadastrado || !dados.dominioNaoAplicavel;

  const itens: ItemOnboarding[] = [
    {
      chave: "organizacao_criada",
      label: "Organização criada",
      status: dados.organizacaoExiste ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "plano_selecionado",
      label: "Plano configurado",
      status: dados.planoSelecionado ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    // Fase 151.4.
    {
      chave: "assinatura_configurada",
      label: "Assinatura configurada",
      status: dados.assinaturaConfigurada ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "owner_criado",
      label: "Owner criado",
      status: dados.ownerExiste ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "branding_configurado",
      label: "Branding configurado",
      status: dados.brandingConfigurado ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    // Fase 151.4.
    {
      chave: "primeiros_imoveis",
      label: "Primeiros imóveis cadastrados",
      status: dados.primeirosImoveisCadastrados ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    // Sempre CONCLUIDO no modelo de acesso atual (path /{slug}/... já
    // funciona desde a criação da organização) — só fica meaningful de
    // verdade quando/se subdomínio wildcard real for provisionado (TODO
    // arquitetural, ver P.10.4.1).
    {
      chave: "subdominio_syntaks",
      label: "Subdomínio syntaks disponível",
      status: "CONCLUIDO",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "dominio_cadastrado",
      label: "Domínio personalizado cadastrado",
      status: dados.dominioCustomCadastrado ? "CONCLUIDO" : "PENDENTE",
      aplicavel: dominioAplicavel,
      manual: false,
    },
    {
      chave: "dns_configurado",
      label: "DNS configurado",
      status: !dados.dominioCustomCadastrado ? "PENDENTE" : dados.dominioCustomVerificado ? "CONCLUIDO" : "EM_ANDAMENTO",
      aplicavel: dominioAplicavel,
      manual: false,
    },
    {
      chave: "dominio_verificado",
      label: "Domínio verificado",
      status: !dados.dominioCustomCadastrado ? "PENDENTE" : dados.dominioCustomVerificado ? "CONCLUIDO" : "EM_ANDAMENTO",
      aplicavel: dominioAplicavel,
      manual: false,
    },
    {
      chave: "https_ativo",
      label: "HTTPS ativo",
      status: !dados.dominioCustomCadastrado ? "PENDENTE" : dados.dominioCustomAtivo ? "CONCLUIDO" : "EM_ANDAMENTO",
      aplicavel: dominioAplicavel,
      manual: false,
    },
    {
      chave: "email_configurado",
      label: "E-mail configurado",
      status: dados.emailDomainCadastrado ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "email_verificado",
      label: "E-mail verificado",
      status: !dados.emailDomainCadastrado ? "PENDENTE" : dados.emailDomainVerificado ? "CONCLUIDO" : "EM_ANDAMENTO",
      aplicavel: true,
      manual: false,
    },
    // Fase 151.4 — as duas únicas etapas genuinamente manuais.
    {
      chave: "treinamento_cliente",
      label: "Treinamento do cliente realizado",
      status: dados.treinamentoConcluidoEm ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: true,
    },
    {
      chave: "pronta_para_publicacao",
      label: "Organização pronta para publicação",
      status: publicationStatus === "PRONTO" ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: false,
    },
    {
      chave: "implantacao_concluida",
      label: "Implantação concluída",
      status: dados.implantacaoConcluidaEm ? "CONCLUIDO" : "PENDENTE",
      aplicavel: true,
      manual: true,
    },
  ];

  const aplicaveis = itens.filter((i) => i.aplicavel);
  const concluidos = aplicaveis.filter((i) => i.status === "CONCLUIDO");
  const percentualConclusao =
    aplicaveis.length === 0 ? 0 : Math.round((concluidos.length / aplicaveis.length) * 100);

  // "organizacao_criada", "plano_selecionado" e "subdominio_syntaks" são
  // estruturalmente sempre CONCLUIDO pra qualquer organização real (toda
  // Organization tem planId NOT NULL desde a criação) — não contam como
  // "progresso" pra decidir NAO_INICIADA vs. EM_ANDAMENTO.
  const BASELINE_SEMPRE_CONCLUIDO = 3;

  // Algo foi CADASTRADO (owner convidado, domínio, e-mail) mas ficou pela
  // metade — distinto do estado normal logo após criar a organização
  // (ninguém convidado ainda não é "pendência", é só o próximo passo).
  const temPendenciaAtiva =
    (dados.ownerExiste && !dados.ownerAtivo) ||
    (dados.dominioCustomCadastrado && !dados.dominioCustomAtivo) ||
    (dados.emailDomainCadastrado && !dados.emailDomainVerificado);

  let statusImplantacao: StatusImplantacao;
  if (dados.implantacaoConcluidaEm) {
    statusImplantacao = "CONCLUIDA";
  } else if (concluidos.length <= BASELINE_SEMPRE_CONCLUIDO) {
    statusImplantacao = "NAO_INICIADA";
  } else if (temPendenciaAtiva) {
    statusImplantacao = "COM_PENDENCIAS";
  } else {
    statusImplantacao = "EM_ANDAMENTO";
  }

  return { itens, publicationStatus, statusImplantacao, percentualConclusao };
}

// Checklist de onboarding (P.10.7, estendido na Fase 151.4) — etapas
// automáticas continuam 100% CALCULADAS a partir de dados já existentes
// (nenhum campo novo persistido pra elas, ver P.10.7.1: "preferência:
// calcular automaticamente o máximo possível"). Só as duas etapas
// genuinamente manuais (treinamento, implantação concluída) e a
// marcação de "domínio não aplicável" persistem em
// OnboardingManualStep — tabela nova da Fase 151.4, puramente aditiva.
// Uma única leitura batched (Promise.all) — nunca N+1 (ver P.10.15).
export async function resolverOnboarding(organizationId: string): Promise<Onboarding> {
  const [organization, ownerMember, branding, dominios, emailDomain, assinatura, propertiesCount, etapasManuais] =
    await Promise.all([
      prisma.organization.findUnique({ where: { id: organizationId }, select: { planId: true } }),
      prisma.organizationMember.findFirst({ where: { organizationId, role: "OWNER" }, select: { status: true } }),
      prisma.organizationBranding.findUnique({ where: { organizationId } }),
      prisma.organizationDomain.findMany({ where: { organizationId }, select: { type: true, status: true } }),
      prisma.organizationEmailDomain.findUnique({ where: { organizationId }, select: { status: true } }),
      prismaPlatform.subscription.findFirst({ where: { organizationId }, select: { id: true } }),
      prisma.property.count({ where: { organizationId } }),
      prisma.onboardingManualStep.findMany({ where: { organizationId } }),
    ]);

  const dominioCustom = dominios.find((d) => d.type === "CUSTOM") ?? null;
  const etapaTreinamento = etapasManuais.find((e) => e.chave === "treinamento_cliente") ?? null;
  const etapaImplantacao = etapasManuais.find((e) => e.chave === "implantacao_concluida") ?? null;
  const etapaDominio = etapasManuais.find((e) => e.chave === "dominio_personalizado") ?? null;

  return calcularOnboarding({
    organizacaoExiste: organization !== null,
    planoSelecionado: Boolean(organization?.planId),
    ownerExiste: ownerMember !== null,
    ownerAtivo: ownerMember?.status === "ACTIVE",
    brandingConfigurado: branding !== null,
    dominioCustomCadastrado: dominioCustom !== null,
    dominioCustomVerificado: dominioCustom ? dominioCustom.status === "VERIFIED" || dominioCustom.status === "ACTIVE" : false,
    dominioCustomAtivo: dominioCustom ? dominioCustom.status === "ACTIVE" : false,
    dominioNaoAplicavel: etapaDominio?.naoAplicavel ?? false,
    emailDomainCadastrado: emailDomain !== null,
    emailDomainVerificado: emailDomain ? emailDomain.status === "VERIFIED" || emailDomain.status === "ACTIVE" : false,
    assinaturaConfigurada: assinatura !== null,
    primeirosImoveisCadastrados: propertiesCount > 0,
    treinamentoConcluidoEm: etapaTreinamento?.concluidoEm ?? null,
    implantacaoConcluidaEm: etapaImplantacao?.concluidoEm ?? null,
  });
}
