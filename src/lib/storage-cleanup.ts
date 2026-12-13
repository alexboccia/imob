import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getR2Client } from "@/lib/r2";

// =======================================================================
// Processamento manual das tarefas de limpeza de storage (Fase 120-D)
// =======================================================================
// Pura o suficiente para ser testada sem banco: recebe os dados da
// tarefa já carregados (prefixo, data de elegibilidade) e decide/executa
// a varredura do R2. A decisão de QUAL tarefa processar, a transição de
// status (PENDENTE → EM_PROCESSAMENTO → CONCLUIDA/FALHOU) e a auditoria
// ficam na Server Action (src/app/platform/storage-cleanup/actions.ts),
// que é quem toca o banco.

export class TarefaNaoElegivelError extends Error {}

/** Lista (sem apagar nada) todos os objetos sob o prefixo da tarefa. */
export async function listarObjetosDoPrefixo(
  bucket: string,
  prefix: string
): Promise<{ key: string; size: number }[]> {
  const client = getR2Client();
  const objetos: { key: string; size: number }[] = [];
  let continuationToken: string | undefined;

  do {
    const resposta = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: continuationToken })
    );
    for (const objeto of resposta.Contents ?? []) {
      if (!objeto.Key) continue;
      objetos.push({ key: objeto.Key, size: objeto.Size ?? 0 });
    }
    continuationToken = resposta.IsTruncated ? resposta.NextContinuationToken : undefined;
  } while (continuationToken);

  return objetos;
}

export type RelatorioDryRun = {
  prefix: string;
  totalObjetos: number;
  tamanhoTotalBytes: number;
  elegivel: boolean;
  eligibleAt: Date;
};

/**
 * Dry-run: SEMPRE só leitura (ListObjectsV2), nunca chama exclusão —
 * usado tanto pela pré-visualização quanto, internamente, pelo
 * processamento real (que relista antes de apagar, pra idempotência).
 */
export async function inventariarTarefa(
  bucket: string,
  prefix: string,
  eligibleAt: Date,
  agora: Date = new Date()
): Promise<RelatorioDryRun> {
  const objetos = await listarObjetosDoPrefixo(bucket, prefix);
  return {
    prefix,
    totalObjetos: objetos.length,
    tamanhoTotalBytes: objetos.reduce((soma, o) => soma + o.size, 0),
    elegivel: agora >= eligibleAt,
    eligibleAt,
  };
}

/** Lança se a retenção de 30 dias ainda não passou — nunca contornável pelo processamento manual. */
export function garantirElegibilidade(eligibleAt: Date, agora: Date = new Date()): void {
  if (agora < eligibleAt) {
    throw new TarefaNaoElegivelError(
      `Esta tarefa só pode ser processada a partir de ${eligibleAt.toISOString()} (retenção de 30 dias).`
    );
  }
}
