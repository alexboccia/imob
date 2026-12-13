"use server";

import { revalidatePath } from "next/cache";
import { prismaPlatform } from "@/lib/prisma";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { logPlatformActivity } from "@/lib/platform/audit";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import {
  inventariarTarefa,
  garantirElegibilidade,
  TarefaNaoElegivelError,
  listarObjetosDoPrefixo,
  type RelatorioDryRun,
} from "@/lib/storage-cleanup";
import { removerChavesR2 } from "@/lib/r2-media";
import { logger } from "@/lib/logger";

// =======================================================================
// Processamento manual das tarefas de limpeza de storage (Fase 120-D)
// =======================================================================
// Nenhuma limpeza real foi (ou pode ser) executada durante a Fase 120 —
// confirmado nos testes: sem autorização de Super Admin, sem confirmação
// explícita e sem a retenção de 30 dias já vencida, nenhuma destas
// actions apaga nada. O modo de simulação (visualizarTarefaLimpeza) é o
// único caminho disponível até a decisão operacional de ativar a limpeza
// de verdade for tomada caso a caso, tarefa por tarefa.

async function exigirSuperAdmin() {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) {
    throw new Error("Acesso negado: apenas o Super Admin pode operar a limpeza de storage.");
  }
  return operador;
}

async function bucketConfigurado(): Promise<string> {
  const bucket = process.env.R2_BUCKET_NAME;
  if (!bucket) throw new Error("R2_BUCKET_NAME não configurado.");
  return bucket;
}

// Fase 120-finalização — recuperação de falha por reinício do processo:
// sem isto, uma tarefa que ficasse travada em EM_PROCESSAMENTO (o
// servidor caiu entre a trava e a conclusão) nunca mais seria elegível
// pra travar de novo — o guard de concorrência original só permitia
// PENDENTE/FALHOU no WHERE. Um limiar generoso (10 minutos — bem mais
// que o tempo esperado de uma varredura+remoção real) permite que uma
// trava "morta" seja retomada, sem abrir uma janela realista de duas
// execuções simultâneas de verdade (que levariam segundos, não minutos).
const LIMIAR_TRAVA_EXPIRADA_MS = 10 * 60 * 1000;

/**
 * Dry-run: NUNCA apaga nada, só lista o que existe sob o prefixo da
 * tarefa (via ListObjectsV2) e informa se a retenção de 30 dias já
 * venceu. Disponível mesmo para tarefas ainda não elegíveis — é só
 * leitura, sem efeito colateral algum.
 */
export async function visualizarTarefaLimpeza(
  taskId: string
): Promise<{ ok: true; relatorio: RelatorioDryRun } | { ok: false; erro: string }> {
  await exigirSuperAdmin();

  const tarefa = await prismaPlatform.platformStorageCleanupTask.findUnique({ where: { id: taskId } });
  if (!tarefa) return { ok: false, erro: "Tarefa não encontrada." };

  try {
    const bucket = await bucketConfigurado();
    const relatorio = await inventariarTarefa(bucket, tarefa.prefix, tarefa.eligibleAt);
    return { ok: true, relatorio };
  } catch (erro) {
    logger.error("Falha ao gerar dry-run de limpeza de storage", erro, {
      modulo: "storage-cleanup",
    });
    return { ok: false, erro: "Não foi possível consultar o R2 agora. Tente novamente." };
  }
}

/**
 * Processamento REAL — a única função deste arquivo que de fato apaga
 * objetos no R2. Protegida por: (1) papel exclusivo de Super Admin; (2)
 * confirmação explícita digitada (slug da organização); (3) retenção de
 * 30 dias, nunca antecipável; (4) transição atômica de status
 * (PENDENTE→EM_PROCESSAMENTO só se ainda estiver PENDENTE — concorrência
 * de dois operadores clicando ao mesmo tempo nunca processa a mesma
 * tarefa duas vezes em paralelo); (5) idempotente — relista antes de
 * apagar, então reprocessar uma tarefa já parcialmente limpa é seguro.
 */
export async function processarTarefaLimpeza(
  taskId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const tarefa = await prismaPlatform.platformStorageCleanupTask.findUnique({ where: { id: taskId } });
  if (!tarefa) return erroGenerico("Tarefa não encontrada.");

  const confirmacao = String(formData.get("confirmacao") ?? "").trim();
  if (confirmacao !== tarefa.organizationSlug) {
    return erroGenerico(`Digite exatamente "${tarefa.organizationSlug}" para confirmar a limpeza definitiva.`);
  }

  try {
    garantirElegibilidade(tarefa.eligibleAt);
  } catch (erro) {
    if (erro instanceof TarefaNaoElegivelError) return erroGenerico(erro.message);
    throw erro;
  }

  if (tarefa.status === "CONCLUIDA") {
    return erroGenerico("Esta tarefa já foi concluída anteriormente.");
  }

  // Concorrência: só avança se AINDA estiver PENDENTE/FALHOU, OU se
  // estiver EM_PROCESSAMENTO há mais tempo que o limiar de trava
  // expirada (recuperação de falha — ver comentário da constante acima;
  // nunca rouba uma execução realmente em andamento, só uma travada por
  // um processo que morreu). updateMany com essa condição no WHERE é
  // atômico no Postgres — count !== 1 significa que outra execução
  // pegou esta tarefa primeiro.
  const travada = await prismaPlatform.platformStorageCleanupTask.updateMany({
    where: {
      id: taskId,
      OR: [
        { status: { in: ["PENDENTE", "FALHOU"] } },
        { status: "EM_PROCESSAMENTO", updatedAt: { lt: new Date(Date.now() - LIMIAR_TRAVA_EXPIRADA_MS) } },
      ],
    },
    data: { status: "EM_PROCESSAMENTO" },
  });
  if (travada.count !== 1) {
    return erroGenerico("Esta tarefa já está sendo processada por outra sessão. Tente novamente em instantes.");
  }

  try {
    const bucket = await bucketConfigurado();
    // Idempotência: relista agora (não confia em um dry-run antigo) —
    // reprocessar uma tarefa já parcialmente limpa só encontra o que
    // ainda falta.
    const objetos = await listarObjetosDoPrefixo(bucket, tarefa.prefix);
    const { tentativas, lotesComFalha } = await removerChavesR2(bucket, objetos.map((o) => o.key));

    if (lotesComFalha > 0) {
      await prismaPlatform.platformStorageCleanupTask.update({
        where: { id: taskId },
        data: {
          status: "FALHOU",
          attempts: { increment: 1 },
          lastError: `${lotesComFalha} lote(s) de exclusão falharam (${tentativas} chaves tentadas).`,
          processedAt: new Date(),
        },
      });
      return erroGenerico(
        `Processamento parcial: ${lotesComFalha} lote(s) falharam. A tarefa foi marcada como FALHOU — pode ser reprocessada.`
      );
    }

    await prismaPlatform.platformStorageCleanupTask.update({
      where: { id: taskId },
      data: { status: "CONCLUIDA", attempts: { increment: 1 }, processedAt: new Date(), lastError: null },
    });

    await logPlatformActivity({
      platformOperatorId: operador.id,
      action: "STORAGE_CLEANUP_TASK_PROCESSED",
      entity: "PlatformStorageCleanupTask",
      entityId: taskId,
      organizationId: tarefa.organizationId,
      metadata: { prefix: tarefa.prefix, objetosRemovidos: tentativas },
    });
  } catch (erro) {
    logger.error("Falha ao processar tarefa de limpeza de storage", erro, {
      modulo: "storage-cleanup",
      platformOperatorId: operador.id,
    });
    await prismaPlatform.platformStorageCleanupTask.update({
      where: { id: taskId },
      data: {
        status: "FALHOU",
        attempts: { increment: 1 },
        lastError: "Erro inesperado — ver logs do servidor.",
        processedAt: new Date(),
      },
    });
    return erroGenerico("Falha ao processar a limpeza. A tarefa foi marcada como FALHOU — pode ser reprocessada.");
  }

  revalidatePath("/platform/storage-cleanup");
  return sucesso("Limpeza concluída.");
}
