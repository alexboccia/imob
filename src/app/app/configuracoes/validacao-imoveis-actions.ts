"use server";

// Fase 145 — configuração de validação periódica de imóveis por
// organização. Mesmo padrão de comissao-actions.ts (leitura + escrita
// lado a lado, mesmo portão de permissão, log de auditoria na mesma
// transação da escrita).

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CONFIGURACOES } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import { logActivity, diffAuditavel } from "@/lib/activity-log";
import {
  validarPeriodicidadeDias,
  validarPrazoLembrete,
  PERIODICIDADE_PADRAO_DIAS,
} from "@/lib/validacao-imovel/configuracao";

export type ConfiguracaoValidacaoImoveis = {
  ativo: boolean;
  periodicidadeDias: number;
  lembreteAtivo: boolean;
  lembretePrazoDias: number;
};

export async function buscarConfiguracaoValidacaoImoveis(
  organizationId: string
): Promise<ConfiguracaoValidacaoImoveis> {
  return withOrganization(organizationId, async () => {
    const settings = await prisma.organizationSettings.findUnique({
      where: { organizationId },
      select: {
        propertyValidationEnabled: true,
        propertyValidationIntervalDays: true,
        propertyValidationReminderEnabled: true,
        propertyValidationReminderDays: true,
      },
    });
    return {
      ativo: settings?.propertyValidationEnabled ?? false,
      periodicidadeDias: settings?.propertyValidationIntervalDays ?? PERIODICIDADE_PADRAO_DIAS,
      lembreteAtivo: settings?.propertyValidationReminderEnabled ?? false,
      lembretePrazoDias: settings?.propertyValidationReminderDays ?? 7,
    };
  });
}

export async function salvarConfiguracaoValidacaoImoveis(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session) redirect("/app/login");
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CONFIGURACOES)) {
    return erroAcessoNegado();
  }

  const organizationId = await requireOrganizationId();

  // Switch do design system (Base UI) submete "on"/ausente, mesmo
  // contrato de um checkbox nativo — ver comentário em
  // src/components/ui/switch.tsx.
  const ativo = formData.get("propertyValidationEnabled") === "on";
  const lembreteAtivo = formData.get("propertyValidationReminderEnabled") === "on";

  const periodicidadeBruta = Number(formData.get("propertyValidationIntervalDays"));
  const periodicidade = validarPeriodicidadeDias(periodicidadeBruta);
  if (!periodicidade.ok) return erroGenerico(periodicidade.erro);

  const lembretePrazoBruto = Number(formData.get("propertyValidationReminderDays"));
  const lembretePrazo = validarPrazoLembrete(lembretePrazoBruto);
  if (!lembretePrazo.ok) return erroGenerico(lembretePrazo.erro);

  await withOrganization(organizationId, async () => {
    const registroAnterior = await prisma.organizationSettings.findUnique({
      where: { organizationId },
      select: {
        propertyValidationEnabled: true,
        propertyValidationIntervalDays: true,
        propertyValidationReminderEnabled: true,
        propertyValidationReminderDays: true,
      },
    });
    const anterior = {
      propertyValidationEnabled: registroAnterior?.propertyValidationEnabled ?? false,
      propertyValidationIntervalDays:
        registroAnterior?.propertyValidationIntervalDays ?? PERIODICIDADE_PADRAO_DIAS,
      propertyValidationReminderEnabled: registroAnterior?.propertyValidationReminderEnabled ?? false,
      propertyValidationReminderDays: registroAnterior?.propertyValidationReminderDays ?? 7,
    };

    // Liga a partir de um estado desligado: registra ESTE instante como
    // piso de elegibilidade (ver comentário do campo no schema). Virar a
    // chave de novo sem nunca ter desligado não reseta o piso — não há
    // motivo pra isso, e resetaria sem necessidade a janela de quem já
    // estava sendo processado.
    const ligandoAgora = ativo && !anterior.propertyValidationEnabled;

    const depois = {
      propertyValidationEnabled: ativo,
      propertyValidationIntervalDays: periodicidade.valor,
      propertyValidationReminderEnabled: lembreteAtivo,
      propertyValidationReminderDays: lembretePrazo.valor,
      ...(ligandoAgora ? { propertyValidationEnabledAt: new Date() } : {}),
      ...(!ativo ? { propertyValidationEnabledAt: null } : {}),
    };

    await prisma.$transaction(async (tx) => {
      await tx.organizationSettings.upsert({
        where: { organizationId },
        update: depois,
        create: { organizationId, ...depois },
      });

      await logActivity(
        {
          organizationId,
          userId: session.user.id,
          entity: "OrganizationSettings",
          action: "property_validation_settings_updated",
          payload: diffAuditavel(anterior, depois, [
            "propertyValidationEnabled",
            "propertyValidationIntervalDays",
            "propertyValidationReminderEnabled",
            "propertyValidationReminderDays",
          ]),
        },
        tx
      );
    });
  });

  revalidatePath("/app/configuracoes");
  return sucesso("Configuração de validação de imóveis salva.");
}
