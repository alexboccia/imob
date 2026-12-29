"use server";

import { revalidatePath } from "next/cache";
import { prisma, prismaPlatform } from "@/lib/prisma";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { logPlatformActivity } from "@/lib/platform/audit";
import { centavosDeReais } from "@/lib/plan-schema";
import { precoEfetivoCents } from "@/lib/entitlements";
import { mesValido, intervaloDoMes, hojeEmSaoPauloComoDataUTC } from "@/lib/mes-cobranca";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";

// Dashboard de Cobrança — mesma filosofia da área de Cobrança da
// organização (ver ./../organizations/[id]/actions.ts, atualizarCobranca):
// registro MANUAL, não há gateway de pagamento integrado. Invoice/Payment
// existiam no schema desde a Fase P.9 sem NENHUM writer (confirmado por
// grep antes desta fase) — estas três actions são os primeiros.
export async function lancarFatura(
  organizationId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const mes = formData.get("mes");
  if (typeof mes !== "string" || !mesValido(mes)) return erroGenerico("Mês inválido.");
  const { inicio, fim } = intervaloDoMes(mes);

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { priceMonthlyCentsOverride: true, plan: { select: { priceMonthlyCents: true } } },
  });
  if (!organizacao) return erroGenerico("Organization não encontrada.");

  // Um lançamento por organização por mês — nunca duas faturas disputando
  // o mesmo período. Anular (VOID) libera o mês pra um novo lançamento.
  const existente = await prismaPlatform.invoice.findFirst({
    where: { organizationId, dueDate: { gte: inicio, lt: fim }, status: { not: "VOID" } },
  });
  if (existente) return erroGenerico("Já existe uma fatura lançada para este mês.");

  const valorRaw = formData.get("valor");
  let amountCents: number | null;
  if (typeof valorRaw === "string" && valorRaw.trim() !== "") {
    amountCents = centavosDeReais(valorRaw);
    if (amountCents === null) return erroGenerico("Valor inválido.");
  } else {
    amountCents = precoEfetivoCents(organizacao.priceMonthlyCentsOverride, organizacao.plan.priceMonthlyCents);
  }
  if (amountCents === null) {
    return erroGenerico("Informe um valor — esta organização não tem preço padrão definido no plano.");
  }

  // prismaPlatform: mesma via de escape cross-tenant já usada em
  // atualizarCobranca (organizations/[id]/actions.ts) — sessão já
  // validada acima, organização arbitrária.
  const assinatura = await prismaPlatform.subscription.findFirst({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  let dueDate = inicio;
  const dataVencimentoRaw = formData.get("dataVencimento");
  if (typeof dataVencimentoRaw === "string" && dataVencimentoRaw) {
    const parsed = new Date(dataVencimentoRaw);
    if (Number.isNaN(parsed.getTime())) return erroGenerico("Data de vencimento inválida.");
    dueDate = parsed;
  }

  const invoice = await prismaPlatform.invoice.create({
    data: {
      organizationId,
      subscriptionId: assinatura?.id ?? null,
      status: "OPEN",
      amountCents,
      currency: "BRL",
      dueDate,
    },
  });

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "INVOICE_CREATED",
    entity: "Invoice",
    entityId: invoice.id,
    organizationId,
    metadata: { mes, amountCents, dueDate: dueDate.toISOString() },
  });

  revalidatePath("/platform/cobranca");
  return sucesso("Fatura lançada.");
}

export async function marcarFaturaPaga(
  invoiceId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const invoice = await prismaPlatform.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) return erroGenerico("Fatura não encontrada.");
  if (invoice.status === "PAID") return erroGenerico("Esta fatura já está marcada como paga.");
  if (invoice.status === "VOID") return erroGenerico("Fatura anulada não pode ser marcada como paga.");

  // Fase 150.1: paidAt é sempre um RÓTULO DE CALENDÁRIO ("dia em que foi
  // pago"), nunca um instante preciso — mesma natureza de dueDate/
  // currentPeriodEnd (ver formatarDataCalendario em @/lib/mes-cobranca).
  // Por isso o default também nasce em meia-noite UTC do dia de hoje, não
  // `new Date()`: um `new Date()` guardaria hora/minuto reais, e exibir
  // esse instante depois como UTC poderia mostrar o dia seguinte pra quem
  // marca a fatura como paga à noite no horário de Brasília.
  let paidAt = hojeEmSaoPauloComoDataUTC();
  const dataPagamentoRaw = formData.get("dataPagamento");
  if (typeof dataPagamentoRaw === "string" && dataPagamentoRaw) {
    const parsed = new Date(dataPagamentoRaw);
    if (Number.isNaN(parsed.getTime())) return erroGenerico("Data de pagamento inválida.");
    paidAt = parsed;
  }

  // Invoice.status + o registro de Payment nascem juntos: nenhuma fatura
  // marcada como paga sem o Payment correspondente que explica o valor
  // recebido, nunca comitados separados (ver mesmo racional de
  // alterarPlano, organizations/[id]/actions.ts).
  await prismaPlatform.$transaction([
    prismaPlatform.invoice.update({ where: { id: invoiceId }, data: { status: "PAID", paidAt } }),
    prismaPlatform.payment.create({
      data: { invoiceId, amountCents: invoice.amountCents, status: "SUCCEEDED", paidAt },
    }),
  ]);

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "INVOICE_PAID",
    entity: "Invoice",
    entityId: invoiceId,
    organizationId: invoice.organizationId,
    metadata: { amountCents: invoice.amountCents, paidAt: paidAt.toISOString() },
  });

  revalidatePath("/platform/cobranca");
  return sucesso("Fatura marcada como paga.");
}

export async function anularFatura(
  invoiceId: string,
  _prevState: ActionState,
  _formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const invoice = await prismaPlatform.invoice.findUnique({ where: { id: invoiceId } });
  if (!invoice) return erroGenerico("Fatura não encontrada.");
  // Nunca anula fatura já paga — isso apagaria o rastro de um pagamento
  // real sem desfazer o Payment associado. Corrigir um erro numa fatura
  // paga é decisão comercial fora do escopo desta action.
  if (invoice.status === "PAID") {
    return erroGenerico("Fatura já paga não pode ser anulada.");
  }

  await prismaPlatform.invoice.update({ where: { id: invoiceId }, data: { status: "VOID" } });

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "INVOICE_VOIDED",
    entity: "Invoice",
    entityId: invoiceId,
    organizationId: invoice.organizationId,
  });

  revalidatePath("/platform/cobranca");
  return sucesso("Fatura anulada.");
}

// Lançamento EM LOTE (briefing Fase 150, seção 5 — aba Faturas): mesma
// regra de lancarFatura (um por organização por mês, valor = preço
// efetivo do plano), só que para TODAS as organizações elegíveis de uma
// vez — nunca organizações Demo (nunca entram em receita real) nem sem
// assinatura ACTIVE (nada a cobrar). Continua idempotente: reexecutar no
// mesmo mês só cria fatura pras que ainda não têm, nunca duplica.
export async function lancarFaturasEmLote(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const mes = formData.get("mes");
  if (typeof mes !== "string" || !mesValido(mes)) return erroGenerico("Mês inválido.");
  const { inicio, fim } = intervaloDoMes(mes);

  const organizacoes = await prismaPlatform.organization.findMany({
    where: { isDemo: false, active: true, subscriptions: { some: { status: "ACTIVE" } } },
    select: {
      id: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true } },
      invoices: { where: { dueDate: { gte: inicio, lt: fim }, status: { not: "VOID" } }, select: { id: true } },
    },
  });

  let criadas = 0;
  let puladas = 0;
  for (const org of organizacoes) {
    if (org.invoices.length > 0) {
      puladas += 1;
      continue;
    }
    const amountCents = precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents);
    if (amountCents === null) {
      puladas += 1;
      continue;
    }
    await prismaPlatform.invoice.create({
      data: {
        organizationId: org.id,
        subscriptionId: org.subscriptions[0]?.id ?? null,
        status: "OPEN",
        amountCents,
        currency: "BRL",
        dueDate: inicio,
      },
    });
    criadas += 1;
  }

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "INVOICE_BATCH_CREATED",
    entity: "Invoice",
    metadata: { mes, criadas, puladas },
  });

  revalidatePath("/platform/cobranca");
  return sucesso(`${criadas} fatura(s) lançada(s). ${puladas} organização(ões) já tinha(m) fatura neste mês ou não tinha(m) preço definido.`);
}
