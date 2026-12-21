import type { Prisma } from "@/generated/prisma/client";
import { prisma, prismaPlatform } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { logActivity } from "@/lib/activity-log";
import {
  gerarTokenValidacao,
  hashTokenValidacao,
  expiracaoValidacao,
  urlPublicaValidacaoImovel,
} from "@/lib/validacao-imovel/token";
import { enviarEmailValidacaoImovel } from "@/lib/email";
import { logger } from "@/lib/logger";
import { PERIODICIDADE_PADRAO_DIAS } from "@/lib/validacao-imovel/configuracao";
import {
  STATUS_IMPEDEM_NOVO_ENVIO,
  STATUS_CONCLUIDOS,
  calcularProximaElegibilidade,
  dataReferenciaInicial,
  elegivelParaValidacao,
} from "@/lib/validacao-imovel/elegibilidade";

// =======================================================================
// Solicitação MANUAL de validação (Fase 145-B)
// =======================================================================
// A automação periódica (Fase 145-D) fica para uma fase seguinte — ver
// RELATORIO.md. Esta é a via manual: "Solicitar validação ao
// proprietário" na ficha do imóvel.

// Campos do imóvel capturados NO MOMENTO da solicitação — o que a tela
// de aprovação compara contra a proposta do proprietário, e contra o
// estado ATUAL do imóvel (para detectar conflito de edição concorrente).
// Nunca o objeto Property inteiro: campos internos (comissão, histórico,
// ids de outras tabelas) não têm função nenhuma aqui.
const CAMPOS_SNAPSHOT = [
  "title",
  "purpose",
  "status",
  "price",
  "rentPrice",
  "condoFee",
  "propertyTax",
  "totalArea",
  "privateArea",
  "bedrooms",
  "suites",
  "bathrooms",
  "parkingSpots",
  "propertyFeatures",
] as const;

function montarSnapshot(imovel: Record<string, unknown>): Prisma.InputJsonValue {
  const snapshot: Record<string, Prisma.InputJsonValue | null> = {};
  for (const campo of CAMPOS_SNAPSHOT) {
    const valor = imovel[campo];
    // Decimal do Prisma não serializa como número em JSON.stringify
    // (viraria objeto) — a mesma razão de diffAuditavel normalizar antes
    // de comparar. Aqui normalizamos antes de persistir no Json.
    snapshot[campo] =
      valor && typeof valor === "object" && "toNumber" in (valor as object)
        ? (valor as { toNumber(): number }).toNumber()
        : (valor as Prisma.InputJsonValue | null);
  }
  return snapshot as Prisma.InputJsonValue;
}

export type ResultadoSolicitacaoValidacao =
  | {
      ok: true;
      batchId: string;
      imoveisIncluidos: number;
      /**
       * Fase 145.1 — só presente quando a organização é Demo (e só
       * então): o link público de validação, pra simular o fluxo
       * completo com dados fictícios sem depender de e-mail real (que
       * a Demo recusa por design — ver enviarEmailValidacaoImovel).
       * NUNCA presente pra uma organização real — não é um mecanismo de
       * "ver o token de qualquer um", só a via de demonstração já
       * prevista pra Demo desde o desenho original desta fase.
       */
      linkSimulacaoDemo?: string;
    }
  | { ok: false; erro: string };

/**
 * Cria um lote de validação para o proprietário de `propertyId`,
 * agrupando também quaisquer OUTROS imóveis do MESMO proprietário que
 * não tenham uma solicitação em aberto — mesmo e-mail, uma linha por
 * imóvel (ver o comentário do schema em PropertyValidationBatch).
 *
 * Protegido contra duplicidade: se o imóvel pedido já tem uma
 * solicitação em curso (qualquer status de STATUS_IMPEDEM_NOVO_ENVIO),
 * recusa — não cria um segundo link ativo para o mesmo imóvel.
 */
export async function solicitarValidacaoManual(opcoes: {
  organizationId: string;
  propertyId: string;
  actorUserId: string;
}): Promise<ResultadoSolicitacaoValidacao> {
  return withOrganization(opcoes.organizationId, async () => {
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: opcoes.organizationId },
      select: { slug: true, isDemo: true },
    });

    const imovel = await prisma.property.findFirst({
      where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
      select: {
        id: true,
        title: true,
        purpose: true,
        status: true,
        price: true,
        rentPrice: true,
        condoFee: true,
        propertyTax: true,
        totalArea: true,
        privateArea: true,
        bedrooms: true,
        suites: true,
        bathrooms: true,
        parkingSpots: true,
        propertyFeatures: true,
        archivedAt: true,
        ownerId: true,
        responsibleMemberId: true,
      },
    });
    if (!imovel) return { ok: false, erro: "Imóvel não encontrado." };
    if (imovel.archivedAt) {
      return { ok: false, erro: "Este imóvel está arquivado e não pode ser enviado para validação." };
    }
    if (!imovel.ownerId) {
      return {
        ok: false,
        erro: "Este imóvel não tem um proprietário vinculado. Cadastre o proprietário antes de solicitar a validação.",
      };
    }

    const proprietario = await prisma.person.findFirst({
      where: { id: imovel.ownerId, organizationId: opcoes.organizationId },
      select: { id: true, name: true, email: true },
    });
    if (!proprietario) return { ok: false, erro: "Proprietário não encontrado." };
    if (!proprietario.email) {
      return {
        ok: false,
        erro:
          "O proprietário deste imóvel não tem e-mail cadastrado. Cadastre um e-mail válido antes de solicitar a validação.",
      };
    }

    const solicitacaoAberta = await prisma.propertyValidationRequest.findFirst({
      where: {
        organizationId: opcoes.organizationId,
        propertyId: imovel.id,
        status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] },
      },
      select: { id: true },
    });
    if (solicitacaoAberta) {
      return {
        ok: false,
        erro: "Já existe uma solicitação de validação em aberto para este imóvel.",
      };
    }

    // Outros imóveis do MESMO proprietário, elegíveis a entrar no MESMO
    // e-mail: mesma organização, não arquivados, sem solicitação em
    // aberto. O imóvel pedido explicitamente entra sempre, mesmo que
    // por acaso não batesse algum destes critérios (ele já foi validado
    // acima individualmente).
    const outrosImoveis = await prisma.property.findMany({
      where: {
        organizationId: opcoes.organizationId,
        ownerId: imovel.ownerId,
        id: { not: imovel.id },
        archivedAt: null,
        validationRequests: {
          none: { status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] } },
        },
      },
      select: {
        id: true,
        title: true,
        purpose: true,
        status: true,
        price: true,
        rentPrice: true,
        condoFee: true,
        propertyTax: true,
        totalArea: true,
        privateArea: true,
        bedrooms: true,
        suites: true,
        bathrooms: true,
        parkingSpots: true,
        propertyFeatures: true,
        responsibleMemberId: true,
      },
    });

    const todosOsImoveis = [imovel, ...outrosImoveis];

    const { batchId, link, motivoEnvio } = await criarLoteEEnviar({
      organizationId: opcoes.organizationId,
      orgSlug: organization.slug,
      origin: "MANUAL",
      actorUserId: opcoes.actorUserId,
      proprietario: { id: proprietario.id, name: proprietario.name, email: proprietario.email },
      imoveis: todosOsImoveis,
    });

    return {
      ok: true,
      batchId,
      imoveisIncluidos: todosOsImoveis.length,
      ...(organization.isDemo && motivoEnvio === "demo" ? { linkSimulacaoDemo: link } : {}),
    };
  });
}

type ImovelParaLote = {
  id: string;
  responsibleMemberId: string | null;
} & Record<string, unknown>;

/**
 * O NÚCLEO compartilhado entre a solicitação MANUAL e a AUTOMÁTICA
 * (Fase 145-D): cria o lote + uma linha por imóvel + registra a
 * auditoria numa transação, depois envia o e-mail e reflete o
 * resultado real do envio no status (nunca finge que enviou pra uma
 * organização REAL — ver enviarEmailValidacaoImovel). A ÚNICA exceção
 * deliberada é `motivo: "demo"`: a Demo recusa e-mail real por design,
 * mas precisa poder demonstrar o fluxo INTEIRO (resposta do
 * proprietário, aprovação) com dados fictícios — por isso, só nesse
 * caso específico, o lote avança como se tivesse sido enviado
 * (AGUARDANDO_PROPRIETARIO), e o link fica disponível pra quem chamou
 * simular a entrega manualmente (nunca por e-mail de verdade).
 */
async function criarLoteEEnviar(opcoes: {
  organizationId: string;
  orgSlug: string;
  origin: "MANUAL" | "AUTOMATIC";
  actorUserId: string | null;
  proprietario: { id: string; name: string; email: string };
  imoveis: ImovelParaLote[];
}): Promise<{ batchId: string; link: string; motivoEnvio?: string }> {
  const token = gerarTokenValidacao();
  const batch = await prisma.$transaction(async (tx) => {
    const batchCriado = await tx.propertyValidationBatch.create({
      data: {
        organizationId: opcoes.organizationId,
        ownerId: opcoes.proprietario.id,
        origin: opcoes.origin,
        tokenHash: hashTokenValidacao(token),
        expiresAt: expiracaoValidacao(),
      },
    });

    await tx.propertyValidationRequest.createMany({
      data: opcoes.imoveis.map((item) => ({
        organizationId: opcoes.organizationId,
        batchId: batchCriado.id,
        propertyId: item.id,
        responsibleMemberId: item.responsibleMemberId,
        status: "AGUARDANDO_ENVIO",
        snapshotDados: montarSnapshot(item),
      })),
    });

    await logActivity(
      {
        organizationId: opcoes.organizationId,
        userId: opcoes.actorUserId,
        entity: "PropertyValidationBatch",
        entityId: batchCriado.id,
        action: opcoes.origin === "MANUAL" ? "solicitado_manual" : "solicitado_automatico",
        payload: { totalImoveis: opcoes.imoveis.length },
      },
      tx
    );

    return batchCriado;
  });

  const link = await urlPublicaValidacaoImovel({
    organizationId: opcoes.organizationId,
    orgSlug: opcoes.orgSlug,
    token,
  });
  const envio = await enviarEmailValidacaoImovel({
    organizationId: opcoes.organizationId,
    para: opcoes.proprietario.email,
    nomeProprietario: opcoes.proprietario.name,
    quantidadeImoveis: opcoes.imoveis.length,
    link,
  });

  if (envio.enviado || envio.motivo === "demo") {
    await prisma.propertyValidationBatch.updateMany({
      where: { id: batch.id, organizationId: opcoes.organizationId },
      data: { sentAt: new Date() },
    });
    await prisma.propertyValidationRequest.updateMany({
      where: { organizationId: opcoes.organizationId, batchId: batch.id },
      data: { status: "AGUARDANDO_PROPRIETARIO" },
    });
  } else {
    await prisma.propertyValidationRequest.updateMany({
      where: { organizationId: opcoes.organizationId, batchId: batch.id },
      data: { status: "FALHA_ENVIO" },
    });
  }

  return { batchId: batch.id, link, motivoEnvio: envio.motivo };
}

// =======================================================================
// Automação periódica (Fase 145-D)
// =======================================================================
// Não existe infraestrutura de cron/worker neste projeto (ver
// RELATORIO.md da Fase 145, seção 2) — o único "job" hoje é o pre-deploy
// da DigitalOcean (scripts/migrate-deploy.ts), que roda a cada deploy,
// nunca periodicamente. As funções abaixo são o PROCESSAMENTO em si,
// pronto para ser chamado pela rota protegida
// src/app/api/jobs/validacao-imoveis/route.ts — o disparo periódico de
// verdade (quem chama essa rota a cada X horas) depende de UMA ação de
// infraestrutura fora deste repositório: configurar um "Scheduled Job"
// no painel da DigitalOcean App Platform (mesmo mecanismo que já roda o
// Job de pre-deploy, só que do tipo agendado em vez de pre-deploy),
// apontando para esta rota com o segredo de
// VALIDACAO_IMOVEIS_CRON_SECRET no header. Não há como fazer essa parte
// só com código — ver o pedido de intervenção no relatório final.

// Status de Property considerados "ativos e elegíveis para anúncio" —
// DRAFT (nunca publicado), SOLD/RENTED/INACTIVE (não é mais um anúncio
// ativo) ficam de fora. Mesmo critério usado no site público para
// decidir o que aparece na busca.
const STATUS_ELEGIVEIS_PARA_ANUNCIO = ["AVAILABLE", "RESERVED"] as const;

// Tetos de volume por execução — nenhuma organização processa mais que
// isto por rodada (a próxima rodada pega o resto), e nenhuma execução
// manda mais que isto de lembretes. Protege contra uma carteira enorme
// virar um pico de centenas de e-mails de uma vez só.
const MAX_IMOVEIS_POR_ORGANIZACAO_POR_EXECUCAO = 50;
const MAX_LEMBRETES_POR_EXECUCAO = 200;

export type ImovelElegivel = {
  id: string;
  ownerId: string;
  responsibleMemberId: string | null;
} & Record<string, unknown>;

/**
 * Imóveis de UMA organização elegíveis para uma NOVA solicitação
 * automática agora. Pura leitura — quem decide criar o lote é
 * `processarOrganizacaoAutomatica`.
 */
async function listarImoveisElegiveis(
  organizationId: string,
  agora: Date
): Promise<ImovelElegivel[]> {
  return withOrganization(organizationId, async () => {
    const settings = await prisma.organizationSettings.findUnique({
      where: { organizationId },
      select: { propertyValidationIntervalDays: true, propertyValidationEnabledAt: true },
    });
    const periodicidadeDias = settings?.propertyValidationIntervalDays ?? PERIODICIDADE_PADRAO_DIAS;

    const candidatos = await prisma.property.findMany({
      where: {
        organizationId,
        archivedAt: null,
        status: { in: [...STATUS_ELEGIVEIS_PARA_ANUNCIO] },
        ownerId: { not: null },
        owner: { email: { not: null } },
        validationRequests: { none: { status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] } } },
      },
      select: {
        id: true,
        ownerId: true,
        responsibleMemberId: true,
        createdAt: true,
        title: true,
        purpose: true,
        status: true,
        price: true,
        rentPrice: true,
        condoFee: true,
        propertyTax: true,
        totalArea: true,
        privateArea: true,
        bedrooms: true,
        suites: true,
        bathrooms: true,
        parkingSpots: true,
        propertyFeatures: true,
        validationRequests: {
          where: { status: { in: [...STATUS_CONCLUIDOS] } },
          orderBy: { reviewedAt: "desc" },
          take: 1,
          select: { reviewedAt: true },
        },
      },
      take: MAX_IMOVEIS_POR_ORGANIZACAO_POR_EXECUCAO * 4, // folga antes do filtro de data, abaixo
    });

    const elegiveis = candidatos.filter((imovel) => {
      const ultimaConcluida = imovel.validationRequests[0]?.reviewedAt ?? null;
      const referencia = dataReferenciaInicial({
        createdAt: imovel.createdAt,
        automacaoAtivadaEm: settings?.propertyValidationEnabledAt ?? null,
      });
      const proxima = calcularProximaElegibilidade({
        ultimaValidacaoConcluida: ultimaConcluida,
        dataReferenciaInicial: referencia,
        periodicidadeDias,
      });
      return elegivelParaValidacao({ proximaElegibilidade: proxima, agora });
    });

    return elegiveis
      .slice(0, MAX_IMOVEIS_POR_ORGANIZACAO_POR_EXECUCAO)
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- descarta só o campo auxiliar de consulta
      .map(({ validationRequests, ...resto }) => resto) as ImovelElegivel[];
  });
}

export type ResultadoProcessamentoOrganizacao = {
  organizationId: string;
  lotesCriados: number;
  imoveisIncluidos: number;
  erro?: string;
};

/**
 * Processa UMA organização: agrupa os imóveis elegíveis por
 * proprietário e cria um lote automático por proprietário (mesmo
 * agrupamento da solicitação manual). Erros de UM proprietário nunca
 * derrubam os demais desta organização — cada lote é isolado em seu
 * próprio try/catch, e a falha fica registrada no log, nunca silenciosa.
 */
async function processarOrganizacaoAutomatica(
  organizationId: string,
  agora: Date
): Promise<ResultadoProcessamentoOrganizacao> {
  const resultado: ResultadoProcessamentoOrganizacao = {
    organizationId,
    lotesCriados: 0,
    imoveisIncluidos: 0,
  };
  try {
    const elegiveis = await listarImoveisElegiveis(organizationId, agora);
    if (elegiveis.length === 0) return resultado;

    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { slug: true },
    });

    const porProprietario = new Map<string, ImovelElegivel[]>();
    for (const imovel of elegiveis) {
      const lista = porProprietario.get(imovel.ownerId) ?? [];
      lista.push(imovel);
      porProprietario.set(imovel.ownerId, lista);
    }

    for (const [ownerId, imoveisDoDono] of porProprietario) {
      try {
        const proprietario = await withOrganization(organizationId, () =>
          prisma.person.findFirst({
            where: { id: ownerId, organizationId },
            select: { id: true, name: true, email: true },
          })
        );
        if (!proprietario?.email) continue;

        await criarLoteEEnviar({
          organizationId,
          orgSlug: organization.slug,
          origin: "AUTOMATIC",
          actorUserId: null,
          proprietario: { id: proprietario.id, name: proprietario.name, email: proprietario.email },
          imoveis: imoveisDoDono,
        });
        resultado.lotesCriados += 1;
        resultado.imoveisIncluidos += imoveisDoDono.length;
      } catch (erro) {
        logger.error("Falha ao criar lote automático de validação para um proprietário", erro, {
          modulo: "validacao-imovel",
          organizationId,
        });
      }
    }
  } catch (erro) {
    resultado.erro = erro instanceof Error ? erro.message : "Erro desconhecido";
    logger.error("Falha ao processar validação automática de uma organização", erro, {
      modulo: "validacao-imovel",
      organizationId,
    });
  }
  return resultado;
}

/**
 * Ponto de entrada do job periódico — processa TODAS as organizações
 * com a automação ativa. Nunca lança: cada organização é isolada (ver
 * processarOrganizacaoAutomatica), e o resultado agregado é o que a
 * rota da API devolve para monitoramento.
 */
export async function processarOrganizacoesComAutomacaoAtiva(
  agora: Date = new Date()
): Promise<ResultadoProcessamentoOrganizacao[]> {
  // prismaPlatform (client SEM a guarda de tenant) só para ESTA varredura
  // cross-tenant deliberada — "quais organizações têm a automação
  // ligada" é, por natureza, uma pergunta sobre todas elas. Tudo que
  // vem depois (listarImoveisElegiveis, criarLoteEEnviar) volta a usar
  // `prisma` guardado, sempre com o organizationId de UMA organização
  // por vez.
  const organizacoes = await prismaPlatform.organizationSettings.findMany({
    where: { propertyValidationEnabled: true },
    select: { organizationId: true },
  });

  const resultados: ResultadoProcessamentoOrganizacao[] = [];
  for (const { organizationId } of organizacoes) {
    resultados.push(await processarOrganizacaoAutomatica(organizationId, agora));
  }
  return resultados;
}

/**
 * Lembretes — reenvia o MESMO e-mail (não um texto diferente) para
 * lotes que vão expirar dentro de `propertyValidationReminderDays`
 * dias (ver o rótulo "X dias antes" na tela de configurações — é
 * antes do VENCIMENTO, não depois do envio) e cujo proprietário ainda
 * não respondeu (usedAt null) e que ainda não receberam lembrete
 * nenhum (reminderSentAt null). Marca
 * `reminderSentAt` SEMPRE que tenta, mesmo se o envio falhar — um
 * provedor fora do ar não pode virar um reenvio infinito a cada
 * execução do job.
 *
 * TOKEN ROTACIONADO: só o hash do token original foi persistido (de
 * propósito, ver token.ts) — o bruto não existe mais em lugar nenhum
 * depois do primeiro envio, então não há como reenviar o MESMO link.
 * A solução é gerar um token NOVO para o lote existente (mesmo id,
 * mesmo `expiresAt`, mesmas requests) e sobrescrever `tokenHash`: o
 * link antigo (já entregue, possivelmente ainda na caixa de entrada)
 * passa a responder "inválido" a partir daqui, e o lembrete carrega o
 * único link que continua funcionando. Preferível a reenviar um link
 * quebrado (token vazio) ou a nunca implementar o lembrete de verdade.
 */
export async function enviarLembretesPendentes(
  agora: Date = new Date()
): Promise<{ lembretesEnviados: number }> {
  const organizacoes = await prismaPlatform.organizationSettings.findMany({
    where: { propertyValidationEnabled: true, propertyValidationReminderEnabled: true },
    select: { organizationId: true, propertyValidationReminderDays: true },
  });

  let lembretesEnviados = 0;
  for (const org of organizacoes) {
    if (lembretesEnviados >= MAX_LEMBRETES_POR_EXECUCAO) break;
    // Fase 145.1 — "X dias ANTES do vencimento" (rótulo da tela de
    // configurações), não "X dias DEPOIS do envio": calculado a partir
    // de `expiresAt`, não de `sentAt`. A versão anterior (sentAt + X <=
    // agora) tornava a opção de 15 dias impossível de disparar, já que
    // o link só valia 14 dias no total — bug real, corrigido junto com
    // o aumento de EXPIRACAO_VALIDACAO_DIAS (ver token.ts).
    const expiraDentroDe = new Date(
      agora.getTime() + org.propertyValidationReminderDays * 24 * 60 * 60 * 1000
    );

    const lotesPendentes = await withOrganization(org.organizationId, () =>
      prisma.propertyValidationBatch.findMany({
        where: {
          organizationId: org.organizationId,
          usedAt: null,
          reminderSentAt: null,
          sentAt: { not: null },
          expiresAt: { gt: agora, lte: expiraDentroDe },
        },
        take: MAX_LEMBRETES_POR_EXECUCAO - lembretesEnviados,
        select: {
          id: true,
          ownerId: true,
          owner: { select: { name: true, email: true } },
          requests: { where: { status: "AGUARDANDO_PROPRIETARIO" }, select: { id: true } },
        },
      })
    );

    for (const lote of lotesPendentes) {
      if (lote.requests.length === 0 || !lote.owner.email) {
        await prisma.propertyValidationBatch.updateMany({
          where: { id: lote.id, organizationId: org.organizationId },
          data: { reminderSentAt: agora },
        });
        continue;
      }
      try {
        // O lembrete reaproveita o MESMO template/assunto do e-mail
        // original — não existe um segundo texto "isto é um lembrete"
        // no pedido, e inventar um duplicaria a manutenção do template
        // por um ganho que ninguém pediu.
        const organization = await prisma.organization.findUniqueOrThrow({
          where: { id: org.organizationId },
          select: { slug: true },
        });

        const novoToken = gerarTokenValidacao();
        await prisma.propertyValidationBatch.updateMany({
          where: { id: lote.id, organizationId: org.organizationId },
          data: { tokenHash: hashTokenValidacao(novoToken) },
        });

        await enviarEmailValidacaoImovel({
          organizationId: org.organizationId,
          para: lote.owner.email,
          nomeProprietario: lote.owner.name,
          quantidadeImoveis: lote.requests.length,
          link: await urlPublicaValidacaoImovel({
            organizationId: org.organizationId,
            orgSlug: organization.slug,
            token: novoToken,
          }),
        });
      } finally {
        await prisma.propertyValidationBatch.updateMany({
          where: { id: lote.id, organizationId: org.organizationId },
          data: { reminderSentAt: agora },
        });
        lembretesEnviados += 1;
      }
    }
  }
  return { lembretesEnviados };
}

/**
 * Expira solicitações cujo lote já passou do prazo e o proprietário
 * nunca respondeu. Não mexe no token (ele já fica inválido sozinho por
 * `expiresAt`, ver verificarTokenValidacao) — só torna o estado visível
 * na listagem administrativa, que é o ponto real do pedido ("Sem
 * resposta ou expirados").
 */
export async function expirarSolicitacoesVencidas(
  agora: Date = new Date()
): Promise<{ expiradas: number }> {
  // prismaPlatform (sem a guarda de tenant) — mesma exceção documentada
  // em processarOrganizacoesComAutomacaoAtiva: expirar é, por natureza,
  // uma varredura cross-tenant (qualquer lote vencido, de qualquer
  // organização). Bug real encontrado pela suíte de integração: usar
  // `prisma` guardado aqui SEMPRE lançava (nenhum organizationId no
  // where é possível numa varredura cross-tenant), então esta função
  // nunca tinha funcionado de verdade antes deste teste existir.
  const { count } = await prismaPlatform.propertyValidationRequest.updateMany({
    where: {
      status: "AGUARDANDO_PROPRIETARIO",
      batch: { expiresAt: { lt: agora } },
    },
    data: { status: "EXPIRADO" },
  });
  return { expiradas: count };
}
