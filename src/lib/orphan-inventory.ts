import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getR2Client } from "@/lib/r2";

// =======================================================================
// Inventário de objetos órfãos no R2 (Fase 120-E) — SÓ LEITURA
// =======================================================================
// Nunca exclui nada. Classifica cada objeto encontrado em DUAS
// confianças distintas, exatamente como pedido no planejamento
// (docs/tecnico/imagens/fase-120/05-CICLO-VIDA-R2.md §5.3):
//
// - ALTA CONFIANÇA: o prefixo (organizationId) não corresponde a
//   nenhuma organização existente — objeto de uma organização já
//   excluída que NÃO tem (ou já teve, mas expirou) uma
//   PlatformStorageCleanupTask associada.
// - CONFIANÇA MÉDIA: a organização existe, mas nenhuma referência
//   (Media.url) aponta para este objeto, E ele tem mais de 24h (mesmo
//   limiar já usado por limparMidiasOrfas, pra nunca classificar um
//   upload "em voo" como órfão). NUNCA presumido seguro de apagar só
//   por estar nesta categoria — é candidato, não veredito.
//
// Limitação conhecida e documentada: a comparação de "está em uso" olha
// apenas Media.url nesta primeira versão — outras pastas com URL em
// outro model (hero/perfil/site/materiais) não são cruzadas ainda. Um
// objeto dessas pastas pode aparecer como "confiança média" mesmo
// estando em uso — por isso a classificação nunca autoriza exclusão
// automática, só relatório pra revisão humana.

export type CandidatoOrfao = { key: string; size: number; organizationId: string };

export type RelatorioOrfaos = {
  altaConfianca: CandidatoOrfao[];
  mediaConfianca: CandidatoOrfao[];
  totalObjetosVarridos: number;
  // Fase 120-finalização — soma de bytes por confiança, pra um Super
  // Admin estimar o espaço ocupado sem precisar somar a lista na mão.
  tamanhoAltaConfiancaBytes: number;
  tamanhoMediaConfiancaBytes: number;
};

const IDADE_MINIMA_MS = 24 * 60 * 60 * 1000;

function organizationIdDaChave(key: string): string | null {
  const primeiraBarra = key.indexOf("/");
  if (primeiraBarra <= 0) return null;
  return key.slice(0, primeiraBarra);
}

export async function listarTodosObjetos(
  bucket: string
): Promise<{ key: string; size: number; lastModified?: Date }[]> {
  const client = getR2Client();
  const objetos: { key: string; size: number; lastModified?: Date }[] = [];
  let continuationToken: string | undefined;

  do {
    const resposta = await client.send(
      new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: continuationToken })
    );
    for (const objeto of resposta.Contents ?? []) {
      if (!objeto.Key) continue;
      objetos.push({ key: objeto.Key, size: objeto.Size ?? 0, lastModified: objeto.LastModified });
    }
    continuationToken = resposta.IsTruncated ? resposta.NextContinuationToken : undefined;
  } while (continuationToken);

  return objetos;
}

/**
 * Classifica os objetos já listados (dependência injetada pelo
 * chamador — nunca faz I/O de banco/R2 sozinha, pra ficar testável sem
 * mock pesado) contra o conjunto de organizações existentes e o
 * conjunto de chaves em uso (derivadas de Media.url).
 */
export function classificarOrfaos(
  objetos: { key: string; size: number; lastModified?: Date }[],
  organizacoesExistentes: ReadonlySet<string>,
  chavesEmUso: ReadonlySet<string>,
  agora: Date = new Date()
): RelatorioOrfaos {
  const altaConfianca: CandidatoOrfao[] = [];
  const mediaConfianca: CandidatoOrfao[] = [];

  for (const objeto of objetos) {
    const organizationId = organizationIdDaChave(objeto.key);
    if (!organizationId) continue; // chave fora do padrão esperado — não classificável automaticamente

    if (!organizacoesExistentes.has(organizationId)) {
      altaConfianca.push({ key: objeto.key, size: objeto.size, organizationId });
      continue;
    }

    const idadeMs = objeto.lastModified ? agora.getTime() - objeto.lastModified.getTime() : Infinity;
    if (!chavesEmUso.has(objeto.key) && idadeMs > IDADE_MINIMA_MS) {
      mediaConfianca.push({ key: objeto.key, size: objeto.size, organizationId });
    }
  }

  return {
    altaConfianca,
    mediaConfianca,
    totalObjetosVarridos: objetos.length,
    tamanhoAltaConfiancaBytes: altaConfianca.reduce((soma, c) => soma + c.size, 0),
    tamanhoMediaConfiancaBytes: mediaConfianca.reduce((soma, c) => soma + c.size, 0),
  };
}
