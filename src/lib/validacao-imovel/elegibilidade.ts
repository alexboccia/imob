// Fase 145 — elegibilidade de um imóvel para uma NOVA solicitação de
// validação. Puro: recebe fatos já apurados (quando foi a última
// validação CONCLUÍDA, quando o imóvel foi cadastrado, a periodicidade
// configurada) e devolve datas/decisões — toda consulta ao banco
// (status do imóvel, existência de solicitação em aberto, e-mail do
// proprietário) fica em validacao-imovel/servico.ts, que é quem conhece
// o Prisma.

// Status que CONCLUEM o ciclo de uma solicitação (a data de referência
// para a PRÓXIMA elegibilidade é a conclusão mais recente dentre estes —
// nunca uma solicitação ainda aberta).
export const STATUS_CONCLUIDOS = new Set(["CONFIRMADO", "ATUALIZADO"] as const);

// Status que IMPEDEM um novo envio enquanto durarem (já existe uma
// solicitação em curso para aquele imóvel).
//
// FALHA_ENVIO entra aqui de propósito, mesmo não sendo um estado "em
// aberto" no sentido comum: sem isto, a automação periódica (Fase
// 145-D) recriaria um lote NOVO a cada execução enquanto o provedor de
// e-mail estivesse fora do ar — exatamente o "disparo repetido sem
// controle" que o pedido pede para evitar. Uma falha de envio HOJE só
// é desfeita por uma ação manual (ex.: cancelar a solicitação e
// solicitar de novo pela ficha do imóvel) — não existe ainda um botão
// de "reenviar" dedicado (ver RELATORIO.md, pendências).
export const STATUS_IMPEDEM_NOVO_ENVIO = new Set([
  "AGUARDANDO_ENVIO",
  "AGUARDANDO_PROPRIETARIO",
  "AGUARDANDO_ANALISE",
  "FALHA_ENVIO",
] as const);

/**
 * Próxima data em que o imóvel volta a ser elegível.
 *
 * `ultimaValidacaoConcluida` é a data de conclusão (CONFIRMADO ou
 * ATUALIZADO) mais recente — nunca a de criação/envio. Quando o imóvel
 * nunca foi validado, cai em `dataReferenciaInicial` (cadastro do imóvel
 * OU ativação da automação, o que for mais recente — ver
 * `dataReferenciaInicial` abaixo), para a ativação da automação nunca
 * dar sumariamente elegíveis TODOS os imóveis antigos no mesmo instante.
 */
export function calcularProximaElegibilidade(opcoes: {
  ultimaValidacaoConcluida: Date | null;
  dataReferenciaInicial: Date;
  periodicidadeDias: number;
}): Date {
  const base = opcoes.ultimaValidacaoConcluida ?? opcoes.dataReferenciaInicial;
  return new Date(base.getTime() + opcoes.periodicidadeDias * 24 * 60 * 60 * 1000);
}

/**
 * A data de referência inicial para um imóvel NUNCA validado: o mais
 * recente entre o cadastro do imóvel e a ativação da automação na
 * organização. Sem isto, ativar a automação numa carteira com imóveis
 * de 3 anos atrás tornaria todos elegíveis IMEDIATAMENTE — disparo em
 * massa involuntário, exatamente o que o pedido pede para evitar.
 */
export function dataReferenciaInicial(opcoes: {
  createdAt: Date;
  automacaoAtivadaEm: Date | null;
}): Date {
  if (!opcoes.automacaoAtivadaEm) return opcoes.createdAt;
  return opcoes.createdAt > opcoes.automacaoAtivadaEm ? opcoes.createdAt : opcoes.automacaoAtivadaEm;
}

export function elegivelParaValidacao(opcoes: {
  proximaElegibilidade: Date;
  agora: Date;
}): boolean {
  return opcoes.agora >= opcoes.proximaElegibilidade;
}
