import { NextResponse } from "next/server";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { buscarRelatorioFaturas } from "@/lib/billing/dashboard-financeiro";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { formatarDataCalendario } from "@/lib/mes-cobranca";
import type { InvoiceStatus } from "@/generated/prisma/client";

const LABEL_STATUS: Record<InvoiceStatus, string> = {
  OPEN: "Em aberto",
  PAID: "Paga",
  VOID: "Anulada",
  UNCOLLECTIBLE: "Incobrável",
};

// Mitigação de CSV injection: um campo que comece com =, +, -, @ ou tab
// vira fórmula se o Excel/Sheets abrir o arquivo direto — nenhum dado
// aqui é confiável o bastante (nome de organização é texto livre
// cadastrado por qualquer Super Admin) pra confiar que nunca vai
// começar assim. Prefixo de aspas simples neutraliza sem alterar a
// leitura visual do valor.
function celulaCsv(valor: string): string {
  const perigoso = /^[=+\-@\t]/.test(valor);
  const escapado = valor.replace(/"/g, '""');
  const comPrefixo = perigoso ? `'${escapado}` : escapado;
  return `"${comPrefixo}"`;
}

export async function GET(request: Request) {
  await requirePlatformOperator();

  const url = new URL(request.url);
  const inicioISO = url.searchParams.get("inicio") || undefined;
  const fimISO = url.searchParams.get("fim") || undefined;
  const organizationId = url.searchParams.get("organizationId") || undefined;
  const planId = url.searchParams.get("planId") || undefined;
  const statusRaw = url.searchParams.get("status") || undefined;
  const status =
    statusRaw && ["OPEN", "PAID", "VOID", "UNCOLLECTIBLE"].includes(statusRaw) ? (statusRaw as InvoiceStatus) : undefined;

  const linhas = await buscarRelatorioFaturas({ inicioISO, fimISO, organizationId, planId, status });

  const cabecalho = ["Organização", "Plano", "Status", "Valor (R$)", "Vencimento", "Pago em"];
  const corpo = linhas.map((linha) =>
    [
      linha.organizationName,
      linha.planoNome,
      LABEL_STATUS[linha.status],
      reaisDeCentavos(linha.amountCents),
      formatarDataCalendario(linha.dueDateISO) === "—" ? "" : formatarDataCalendario(linha.dueDateISO),
      formatarDataCalendario(linha.paidAtISO) === "—" ? "" : formatarDataCalendario(linha.paidAtISO),
    ]
      .map(celulaCsv)
      .join(";")
  );

  // ; como separador (não ,) porque reaisDeCentavos usa vírgula decimal —
  // Excel em pt-BR espera ponto e vírgula como separador de CSV por isso
  // mesmo. BOM UTF-8 na frente: sem ele o Excel no Windows interpreta
  // acentos errado.
  const csv = "﻿" + [cabecalho.map(celulaCsv).join(";"), ...corpo].join("\r\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="faturas-syntaks.csv"`,
    },
  });
}
