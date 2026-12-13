// =======================================================================
// Reprocessamento de fotos legadas, por organização, sob demanda (Fase 120-E)
// =======================================================================
// Decisão aprovada (Fase 120, decisão 4): NUNCA migração em massa
// automática — só inventário (sempre disponível, só leitura) e
// reprocessamento sob demanda, restrito a uma organização por vez, e
// DESLIGADO por padrão. A trava abaixo não é só "ninguém clicou no
// botão" — é uma condição de código que precisa ser explicitamente
// revertida por configuração de ambiente antes de qualquer execução
// real ser possível, mesmo que um Super Admin tente.

export function reprocessamentoLegadoHabilitado(): boolean {
  return process.env.LEGACY_REPROCESS_ENABLED === "true";
}

export type InventarioFotosLegadas = {
  totalFotos: number;
  /**
   * Heurística pela extensão do objeto: `.webp` é consistente com já ter
   * passado pelo pipeline novo (Fase 120-B) — NÃO é uma prova definitiva
   * (um WebP poderia ter sido enviado diretamente, antes da Fase 120-B,
   * sem nunca ter sido comprimido/sem ter EXIF removido). Serve só para
   * estimar magnitude, nunca para decidir sozinha o que precisa de
   * reprocessamento.
   */
  possivelmenteJaProcessadas: number;
  possivelmenteLegadas: number;
};

export function classificarMidiaPorExtensao(urls: string[]): InventarioFotosLegadas {
  let possivelmenteJaProcessadas = 0;
  for (const url of urls) {
    if (url.toLowerCase().endsWith(".webp")) possivelmenteJaProcessadas += 1;
  }
  return {
    totalFotos: urls.length,
    possivelmenteJaProcessadas,
    possivelmenteLegadas: urls.length - possivelmenteJaProcessadas,
  };
}
