"use server";

// Fase 148 — Central de Integrações Imobiliárias. Configuração por
// organização e por portal: habilitar/desabilitar, publicação manual ou
// automática, dados de contato/CRECI exigidos pelos conectores, e o
// token do feed (gerado uma vez, nunca reexibido em claro depois —
// mesmo modelo de segredo de convite/recuperação de senha).

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { IntegrationProvider } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CONFIGURACOES } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import { logActivity, diffAuditavel } from "@/lib/activity-log";
import { listarProvedores } from "@/lib/integracoes/provedores";
import { gerarTokenFeed, hashTokenFeed, urlFeed } from "@/lib/integracoes/token";

export type IntegracaoOrganizacao = {
  provider: IntegrationProvider;
  enabled: boolean;
  autoPublish: boolean;
  creci: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  // Só existe quando a organização já gerou o token alguma vez — a
  // página nunca volta a mostrar o valor bruto depois (só o hash fica
  // no banco), então a URL só é exibida no instante da geração/rotação.
  temToken: boolean;
};

export async function buscarIntegracoesOrganizacao(
  organizationId: string
): Promise<IntegracaoOrganizacao[]> {
  return withOrganization(organizationId, async () => {
    const existentes = await prisma.organizationIntegration.findMany({
      where: { organizationId },
      select: {
        provider: true,
        enabled: true,
        autoPublish: true,
        creci: true,
        contactName: true,
        contactEmail: true,
        contactPhone: true,
        feedTokenHash: true,
      },
    });
    const porProvider = new Map(existentes.map((e) => [e.provider, e]));

    return listarProvedores().map(({ id }) => {
      const existente = porProvider.get(id);
      return {
        provider: id,
        enabled: existente?.enabled ?? false,
        autoPublish: existente?.autoPublish ?? false,
        creci: existente?.creci ?? null,
        contactName: existente?.contactName ?? null,
        contactEmail: existente?.contactEmail ?? null,
        contactPhone: existente?.contactPhone ?? null,
        temToken: Boolean(existente),
      };
    });
  });
}

async function autorizarEObterOrganizationId() {
  const session = await auth();
  if (!session) redirect("/app/login");
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CONFIGURACOES)) {
    return { erro: erroAcessoNegado() as ActionState, organizationId: null, session: null };
  }
  const organizationId = await requireOrganizationId();
  return { erro: null, organizationId, session };
}

// Campo próprio (fora do ActionState genérico) pra carregar a URL recém
// gerada — não embutido no `message`, que vira texto de toast efêmero
// (alguns segundos) e nunca daria tempo real de copiar um link com
// segredo. O componente usa este campo pra mostrar a URL num bloco
// persistente, copiável, com o mesmo padrão de GerarAnuncioImovel.tsx.
export type EstadoSalvarIntegracao = ActionState & { urlFeedGerada?: string };

/**
 * Gera (ou rotaciona) o token do feed e habilita/atualiza a
 * configuração do portal numa única ação. Rotacionar invalida
 * IMEDIATAMENTE a URL anterior — qualquer integração já configurada no
 * painel do portal externo com o token antigo para de funcionar, por
 * isso o botão correspondente no formulário avisa antes de confirmar.
 */

export async function salvarIntegracao(
  _prevState: EstadoSalvarIntegracao,
  formData: FormData
): Promise<EstadoSalvarIntegracao> {
  const { erro, organizationId, session } = await autorizarEObterOrganizationId();
  if (erro) return erro;

  const provider = formData.get("provider") as IntegrationProvider | null;
  const provedor = provider ? listarProvedores().find((p) => p.id === provider) : undefined;
  if (!provedor) return erroGenerico("Portal inválido.");

  const enabled = formData.get("enabled") === "on";
  // Defesa em profundidade: o toggle já vem desabilitado na UI para
  // portais sem especificação pública (Buskaza/Deztop hoje), mas o
  // Server Action não pode confiar só nisso — um POST direto não passa
  // pelo `disabled` do form. Sem formato, nunca existe publicação
  // efetiva possível (gerarFeedParaIntegracao já recusa gerar o feed de
  // qualquer forma), então nem perseguir a aparência de "habilitado".
  if (enabled && provedor.formato === null) {
    return erroGenerico(
      `${provedor.nome} ainda não tem especificação pública de feed — aguardando homologação, não é possível habilitar.`
    );
  }
  const autoPublish = formData.get("autoPublish") === "on";
  const creci = String(formData.get("creci") ?? "").trim() || null;
  const contactName = String(formData.get("contactName") ?? "").trim() || null;
  const contactEmail = String(formData.get("contactEmail") ?? "").trim() || null;
  const contactPhone = String(formData.get("contactPhone") ?? "").trim() || null;
  const rotacionarToken = formData.get("rotacionarToken") === "on";

  const tokenGerado = await withOrganization(organizationId!, async () => {
    const anterior = await prisma.organizationIntegration.findUnique({
      where: { organizationId_provider: { organizationId: organizationId!, provider: provedor.id } },
      select: { enabled: true, autoPublish: true },
    });

    // Toda linha nova PRECISA de um token — não existe integração sem
    // feed. Rotação é opcional e só se aplica a uma linha já existente.
    const tokenBruto = rotacionarToken || !anterior ? gerarTokenFeed() : null;
    const tokenHash = tokenBruto ? hashTokenFeed(tokenBruto) : null;

    const dadosComuns = { enabled, autoPublish, creci, contactName, contactEmail, contactPhone };

    await prisma.$transaction(async (tx) => {
      // create/update explícitos em vez de upsert: os dois objetos de um
      // upsert são validados pelo Prisma ANTES de decidir qual ramo
      // roda no banco — um `create` com `feedTokenHash: null` (linha já
      // existente, sem marcar "gerar nova URL") quebrava o salvamento
      // inteiro mesmo nunca chegando a ser usado. `!anterior` garante
      // tokenHash não-nulo sempre que o ramo `create` de fato executa.
      // Achado real, coberto em integracoes-config-actions.test.ts.
      if (anterior) {
        await tx.organizationIntegration.update({
          where: { organizationId_provider: { organizationId: organizationId!, provider: provedor.id } },
          data: {
            ...dadosComuns,
            ...(tokenHash ? { feedTokenHash: tokenHash } : {}),
          },
        });
      } else {
        await tx.organizationIntegration.create({
          data: {
            organizationId: organizationId!,
            provider: provedor.id,
            ...dadosComuns,
            feedTokenHash: tokenHash!,
          },
        });
      }

      if (!anterior && enabled) {
        await tx.integrationLog.create({
          data: {
            organizationId: organizationId!,
            provider: provedor.id,
            action: "ENABLED",
            actorMemberId: session!.user.organizationMemberId,
          },
        });
      } else if (anterior && anterior.enabled !== enabled) {
        await tx.integrationLog.create({
          data: {
            organizationId: organizationId!,
            provider: provedor.id,
            action: enabled ? "ENABLED" : "DISABLED",
            actorMemberId: session!.user.organizationMemberId,
          },
        });
      }
      if (anterior && anterior.autoPublish !== autoPublish) {
        await tx.integrationLog.create({
          data: {
            organizationId: organizationId!,
            provider: provedor.id,
            action: "AUTO_PUBLISH_CHANGED",
            actorMemberId: session!.user.organizationMemberId,
            message: autoPublish ? "Publicação automática ativada" : "Publicação automática desativada",
          },
        });
      }
      if (tokenBruto) {
        await tx.integrationLog.create({
          data: {
            organizationId: organizationId!,
            provider: provedor.id,
            action: "TOKEN_ROTATED",
            actorMemberId: session!.user.organizationMemberId,
          },
        });
      }

      await logActivity(
        {
          organizationId: organizationId!,
          userId: session!.user.id,
          entity: "OrganizationIntegration",
          action: "integration_settings_updated",
          payload: diffAuditavel(
            { enabled: anterior?.enabled ?? false, autoPublish: anterior?.autoPublish ?? false },
            { enabled, autoPublish },
            ["enabled", "autoPublish"]
          ),
        },
        tx
      );
    });

    return tokenBruto;
  });

  revalidatePath("/app/configuracoes");
  if (tokenGerado) {
    return {
      ...sucesso("Integração salva."),
      urlFeedGerada: urlFeed(provedor.id, tokenGerado),
    };
  }
  return sucesso("Integração salva.");
}
