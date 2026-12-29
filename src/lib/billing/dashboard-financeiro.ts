import { prisma, prismaPlatform } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { intervaloDoMes, mesAnterior } from "@/lib/mes-cobranca";
import type { SubscriptionStatus, InvoiceStatus } from "@/generated/prisma/client";

// =======================================================================
// Central Financeira (Fase 150) — camada de leitura, só agregação.
// =======================================================================
// prismaPlatform (via de escape cross-tenant, @/lib/prisma) em toda
// consulta direta a Invoice/Subscription/BillingEvent: são models
// tenant-scoped, e esta tela agrega DE PROPÓSITO através de todas as
// organizações — nunca o caso de uso que a extensão de tenant-scoping
// foi desenhada pra proteger (requirePlatformOperator já valida a sessão
// em toda página/action que chama estas funções). `prisma` comum segue
// válido pra Organization (não é tenant-scoped) e pra ler relações
// aninhadas (subscriptions/invoices via include/select dentro de uma
// consulta de Organization), que não disparam a checagem.
//
// Nenhuma escrita acontece aqui. Todo cálculo financeiro mora NESTE
// arquivo, nunca duplicado entre as abas (Visão geral/Assinaturas/
// Faturas/Inadimplência/Relatórios) — cada aba chama uma destas funções.
//
// REGRA COMERCIAL FIXA (briefing Fase 150, seção 3): organizações
// isDemo=true NUNCA entram em nenhum número de receita real — todo filtro
// abaixo aplica `isDemo: false` explicitamente, nunca por omissão.
//
// "Não invente indicadores históricos quando não houver dados
// suficientes" (briefing, seção 3): séries mensais abaixo leem Invoice
// real (existe desde que a Fase anterior passou a lançar faturas) — um
// mês sem nenhuma Invoice aparece como zero verdadeiro, nunca
// extrapolado. Novas assinaturas/cancelamentos por mês vêm de
// Subscription.createdAt e BillingEvent "ASSINATURA_CANCELADA"
// (logado prospectivamente a partir desta fase, ver
// organizations/[id]/actions.ts e ./../../app/platform/cobranca/actions.ts)
// — meses anteriores à existência do evento mostram 0 real, não "sem
// dados", porque a ausência do evento e a ausência de cancelamento são
// indistinguíveis e as duas dizem a mesma coisa pro usuário: "nenhum
// cancelamento registrado neste mês".

// Exportado (Fase 152) pra Central de Planos reaproveitar a MESMA regra
// de exclusão de Demo, em vez de redefinir um filtro equivalente só pra
// não importar daqui.
export const FILTRO_ORGANIZACAO_REAL = { isDemo: false, active: true } as const;

export type IndicadoresFinanceiros = {
  mrrCents: number;
  arrCents: number;
  faturadoMesCents: number;
  recebidoMesCents: number;
  emAbertoMesCents: number;
  vencidoTotalCents: number;
  taxaInadimplenciaPercentual: number | null;
  ticketMedioCents: number | null;
  assinaturasAtivas: number;
  novasAssinaturasMes: number;
  cancelamentosMes: number;
  churnPercentual: number | null;
  taxaRecebimentoPercentual: number | null;
  proximasCobrancas: Array<{
    organizationId: string;
    organizationName: string;
    dataISO: string;
    valorCents: number | null;
  }>;
};

export async function buscarIndicadoresFinanceiros(mes: string): Promise<IndicadoresFinanceiros> {
  const { inicio, fim } = intervaloDoMes(mes);
  const agora = new Date();

  const organizacoes = await prisma.organization.findMany({
    where: FILTRO_ORGANIZACAO_REAL,
    select: {
      id: true,
      name: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const comAssinatura = organizacoes.map((org) => ({
    org,
    assinatura: org.subscriptions[0] ?? null,
    valorMensal: precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents),
  }));

  const ativas = comAssinatura.filter((l) => l.assinatura?.status === "ACTIVE");
  const mrrCents = ativas.reduce((soma, l) => soma + (l.valorMensal ?? 0), 0);

  const [faturasDoMes, faturasVencidas, novasAssinaturasMes, cancelamentosMes] = await Promise.all([
    prismaPlatform.invoice.findMany({
      where: {
        organization: FILTRO_ORGANIZACAO_REAL,
        dueDate: { gte: inicio, lt: fim },
        status: { not: "VOID" },
      },
      select: { amountCents: true, status: true },
    }),
    // Vencidas: TOTAL em aberto com vencimento no passado, de QUALQUER
    // mês — inadimplência é um estado presente, não um recorte mensal.
    prismaPlatform.invoice.findMany({
      where: { organization: FILTRO_ORGANIZACAO_REAL, status: "OPEN", dueDate: { lt: agora } },
      select: { amountCents: true },
    }),
    prismaPlatform.subscription.count({
      where: {
        organization: FILTRO_ORGANIZACAO_REAL,
        createdAt: { gte: inicio, lt: fim },
        status: { in: ["ACTIVE", "PAST_DUE"] },
      },
    }),
    prismaPlatform.billingEvent.count({
      where: { organization: FILTRO_ORGANIZACAO_REAL, type: "ASSINATURA_CANCELADA", createdAt: { gte: inicio, lt: fim } },
    }),
  ]);

  const recebidoMesCents = faturasDoMes.filter((f) => f.status === "PAID").reduce((s, f) => s + f.amountCents, 0);
  const emAbertoMesCents = faturasDoMes.filter((f) => f.status === "OPEN").reduce((s, f) => s + f.amountCents, 0);
  const faturadoMesCents = faturasDoMes.reduce((s, f) => s + f.amountCents, 0);
  const vencidoTotalCents = faturasVencidas.reduce((s, f) => s + f.amountCents, 0);

  const totalConsiderado = recebidoMesCents + emAbertoMesCents;
  const taxaRecebimentoPercentual = totalConsiderado > 0 ? (recebidoMesCents / totalConsiderado) * 100 : null;
  const taxaInadimplenciaPercentual =
    faturadoMesCents + vencidoTotalCents > 0 ? (vencidoTotalCents / (faturadoMesCents + vencidoTotalCents)) * 100 : null;

  const churnPercentual = ativas.length > 0 ? (cancelamentosMes / (ativas.length + cancelamentosMes)) * 100 : null;

  const proximasCobrancas = comAssinatura
    .filter((l) => l.assinatura?.status === "ACTIVE" && l.assinatura.currentPeriodEnd)
    .map((l) => ({
      organizationId: l.org.id,
      organizationName: l.org.name,
      dataISO: l.assinatura!.currentPeriodEnd!.toISOString(),
      valorCents: l.valorMensal,
    }))
    .sort((a, b) => a.dataISO.localeCompare(b.dataISO))
    .slice(0, 8);

  return {
    mrrCents,
    arrCents: mrrCents * 12,
    faturadoMesCents,
    recebidoMesCents,
    emAbertoMesCents,
    vencidoTotalCents,
    taxaInadimplenciaPercentual,
    ticketMedioCents: ativas.length > 0 ? Math.round(mrrCents / ativas.length) : null,
    assinaturasAtivas: ativas.length,
    novasAssinaturasMes,
    cancelamentosMes,
    churnPercentual,
    taxaRecebimentoPercentual,
    proximasCobrancas,
  };
}

export type PontoEvolucaoMensal = {
  mes: string;
  faturadoCents: number;
  recebidoCents: number;
  mrrNoMesCents: number;
};

// Série de N meses terminando em `mesFinal` (inclusive). faturado/recebido
// vêm de Invoice real (dueDate dentro do mês); mrrNoMesCents é o MRR
// ATUAL projetado pro passado só pelo último mês da série (é o único
// instante que o produto sabe de verdade — não existe histórico de MRR
// dia a dia), os demais meses da série usam o faturado real como
// aproximação de receita recorrente daquele mês.
export async function buscarEvolucaoFinanceira(mesFinal: string, quantidadeMeses: 6 | 12): Promise<PontoEvolucaoMensal[]> {
  const meses: string[] = [mesFinal];
  for (let i = 1; i < quantidadeMeses; i++) meses.unshift(mesAnterior(meses[0]));

  const pontos = await Promise.all(
    meses.map(async (mes) => {
      const { inicio, fim } = intervaloDoMes(mes);
      const faturas = await prismaPlatform.invoice.findMany({
        where: { organization: FILTRO_ORGANIZACAO_REAL, dueDate: { gte: inicio, lt: fim }, status: { not: "VOID" } },
        select: { amountCents: true, status: true },
      });
      return {
        mes,
        faturadoCents: faturas.reduce((s, f) => s + f.amountCents, 0),
        recebidoCents: faturas.filter((f) => f.status === "PAID").reduce((s, f) => s + f.amountCents, 0),
        mrrNoMesCents: faturas.reduce((s, f) => s + f.amountCents, 0),
      };
    })
  );
  return pontos;
}

export type SituacaoFaturas = Record<InvoiceStatus, { quantidade: number; valorCents: number }>;

export async function buscarSituacaoFaturas(mes: string): Promise<SituacaoFaturas> {
  const { inicio, fim } = intervaloDoMes(mes);
  const faturas = await prismaPlatform.invoice.findMany({
    where: { organization: FILTRO_ORGANIZACAO_REAL, dueDate: { gte: inicio, lt: fim } },
    select: { amountCents: true, status: true },
  });
  const base: SituacaoFaturas = {
    OPEN: { quantidade: 0, valorCents: 0 },
    PAID: { quantidade: 0, valorCents: 0 },
    VOID: { quantidade: 0, valorCents: 0 },
    UNCOLLECTIBLE: { quantidade: 0, valorCents: 0 },
  };
  for (const f of faturas) {
    base[f.status].quantidade += 1;
    base[f.status].valorCents += f.amountCents;
  }
  return base;
}

export type ReceitaPorPlano = { planoNome: string; assinaturas: number; mrrCents: number; participacaoPercentual: number };

export async function buscarReceitaPorPlano(): Promise<ReceitaPorPlano[]> {
  const organizacoes = await prisma.organization.findMany({
    where: FILTRO_ORGANIZACAO_REAL,
    select: {
      priceMonthlyCentsOverride: true,
      plan: { select: { name: true, priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
    },
  });

  const porPlano = new Map<string, { assinaturas: number; mrrCents: number }>();
  for (const org of organizacoes) {
    if (org.subscriptions[0]?.status !== "ACTIVE") continue;
    const valor = precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents) ?? 0;
    const atual = porPlano.get(org.plan.name) ?? { assinaturas: 0, mrrCents: 0 };
    porPlano.set(org.plan.name, { assinaturas: atual.assinaturas + 1, mrrCents: atual.mrrCents + valor });
  }

  const mrrTotal = Array.from(porPlano.values()).reduce((s, p) => s + p.mrrCents, 0);
  return Array.from(porPlano.entries())
    .map(([planoNome, dados]) => ({
      planoNome,
      assinaturas: dados.assinaturas,
      mrrCents: dados.mrrCents,
      participacaoPercentual: mrrTotal > 0 ? (dados.mrrCents / mrrTotal) * 100 : 0,
    }))
    .sort((a, b) => b.mrrCents - a.mrrCents);
}

export type PontoCrescimentoBase = { mes: string; novas: number; cancelamentos: number; baseAtivaFinal: number };

// Crescimento líquido/base ativa: igual à ressalva de buscarEvolucaoFinanceira
// — "novas" e "cancelamentos" só existem de fato a partir desta fase
// (Subscription.createdAt já era real antes; BillingEvent
// ASSINATURA_CANCELADA começa a ser escrito agora). baseAtivaFinal é a
// contagem ATUAL de ativas em todos os pontos (não há snapshot histórico
// de "quantas estavam ativas em cada mês passado") — documentado também
// na UI, nunca apresentado como série histórica real de base ativa.
export async function buscarCrescimentoBase(mesFinal: string, quantidadeMeses: 6 | 12): Promise<PontoCrescimentoBase[]> {
  const meses: string[] = [mesFinal];
  for (let i = 1; i < quantidadeMeses; i++) meses.unshift(mesAnterior(meses[0]));

  const baseAtivaAtual = await prismaPlatform.subscription.count({
    where: { organization: FILTRO_ORGANIZACAO_REAL, status: "ACTIVE" },
  });

  return Promise.all(
    meses.map(async (mes) => {
      const { inicio, fim } = intervaloDoMes(mes);
      const [novas, cancelamentos] = await Promise.all([
        prismaPlatform.subscription.count({
          where: {
            organization: FILTRO_ORGANIZACAO_REAL,
            createdAt: { gte: inicio, lt: fim },
            status: { in: ["ACTIVE", "PAST_DUE"] },
          },
        }),
        prismaPlatform.billingEvent.count({
          where: { organization: FILTRO_ORGANIZACAO_REAL, type: "ASSINATURA_CANCELADA", createdAt: { gte: inicio, lt: fim } },
        }),
      ]);
      return { mes, novas, cancelamentos, baseAtivaFinal: baseAtivaAtual };
    })
  );
}

export type FaturaVencida = {
  invoiceId: string;
  organizationId: string;
  organizationName: string;
  amountCents: number;
  dueDateISO: string;
  diasEmAtraso: number;
};

export async function buscarFaturasVencidas(): Promise<FaturaVencida[]> {
  const agora = new Date();
  const faturas = await prismaPlatform.invoice.findMany({
    where: { organization: FILTRO_ORGANIZACAO_REAL, status: "OPEN", dueDate: { lt: agora } },
    orderBy: { dueDate: "asc" },
    select: { id: true, organizationId: true, organization: { select: { name: true } }, amountCents: true, dueDate: true },
  });
  return faturas.map((f) => ({
    invoiceId: f.id,
    organizationId: f.organizationId,
    organizationName: f.organization.name,
    amountCents: f.amountCents,
    dueDateISO: f.dueDate!.toISOString(),
    diasEmAtraso: Math.floor((agora.getTime() - f.dueDate!.getTime()) / (24 * 60 * 60 * 1000)),
  }));
}

export type FiltroRelatorio = {
  inicioISO?: string;
  fimISO?: string;
  organizationId?: string;
  planId?: string;
  status?: InvoiceStatus;
};

export type LinhaRelatorio = {
  invoiceId: string;
  organizationName: string;
  planoNome: string;
  status: InvoiceStatus;
  amountCents: number;
  dueDateISO: string | null;
  paidAtISO: string | null;
};

// "fim" do filtro vem de <input type="date"> — "2026-01-31" sozinho é
// meia-noite UTC daquele dia, excluiria o próprio dia 31 se usado direto
// como `lt`. Soma 1 dia pra tornar o filtro inclusivo do dia escolhido.
function fimInclusivo(fimISO: string): Date {
  const data = new Date(fimISO);
  return new Date(data.getTime() + 24 * 60 * 60 * 1000);
}

export async function buscarRelatorioFaturas(filtro: FiltroRelatorio): Promise<LinhaRelatorio[]> {
  const faturas = await prismaPlatform.invoice.findMany({
    where: {
      organization: { ...FILTRO_ORGANIZACAO_REAL, active: undefined }, // relatório inclui organizações suspensas, só nunca Demo
      ...(filtro.organizationId ? { organizationId: filtro.organizationId } : {}),
      ...(filtro.status ? { status: filtro.status } : {}),
      ...(filtro.inicioISO || filtro.fimISO
        ? {
            dueDate: {
              ...(filtro.inicioISO ? { gte: new Date(filtro.inicioISO) } : {}),
              ...(filtro.fimISO ? { lt: fimInclusivo(filtro.fimISO) } : {}),
            },
          }
        : {}),
      ...(filtro.planId ? { organization: { planId: filtro.planId, isDemo: false } } : {}),
    },
    orderBy: { dueDate: "desc" },
    select: {
      id: true,
      status: true,
      amountCents: true,
      dueDate: true,
      paidAt: true,
      organization: { select: { name: true, plan: { select: { name: true } } } },
    },
  });

  return faturas.map((f) => ({
    invoiceId: f.id,
    organizationName: f.organization.name,
    planoNome: f.organization.plan.name,
    status: f.status,
    amountCents: f.amountCents,
    dueDateISO: f.dueDate?.toISOString() ?? null,
    paidAtISO: f.paidAt?.toISOString() ?? null,
  }));
}

export type { SubscriptionStatus };
