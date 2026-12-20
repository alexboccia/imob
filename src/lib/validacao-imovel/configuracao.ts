// Fase 145 — regras de validação da CONFIGURAÇÃO de validação periódica
// (não confundir com a validação do IMÓVEL em si, que é o resto deste
// diretório). Puro: nenhuma consulta, nenhum I/O — só as regras que o
// formulário de configurações e a server action precisam aplicar.

export const PERIODICIDADE_MINIMA_DIAS = 30;
export const PERIODICIDADE_MAXIMA_DIAS = 180;
export const PERIODICIDADE_PADRAO_DIAS = 30;

export const LEMBRETE_PRAZOS_VALIDOS = [7, 15] as const;
export type PrazoLembrete = (typeof LEMBRETE_PRAZOS_VALIDOS)[number];

export type ResultadoValidacaoPeriodicidade =
  | { ok: true; valor: number }
  | { ok: false; erro: string };

// Número inteiro livre entre 30 e 180 — DELIBERADAMENTE não um enum
// fechado (o pedido rejeita explicitamente opções predefinidas). Aceita
// 45, 75, 100, 150... qualquer inteiro no intervalo.
export function validarPeriodicidadeDias(valor: unknown): ResultadoValidacaoPeriodicidade {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    return { ok: false, erro: "Informe um número de dias." };
  }
  if (!Number.isInteger(valor)) {
    return { ok: false, erro: "A periodicidade deve ser um número inteiro de dias." };
  }
  if (valor < PERIODICIDADE_MINIMA_DIAS || valor > PERIODICIDADE_MAXIMA_DIAS) {
    return {
      ok: false,
      erro: `A periodicidade deve estar entre ${PERIODICIDADE_MINIMA_DIAS} e ${PERIODICIDADE_MAXIMA_DIAS} dias.`,
    };
  }
  return { ok: true, valor };
}

export type ResultadoValidacaoLembrete =
  | { ok: true; valor: PrazoLembrete }
  | { ok: false; erro: string };

// Diferente da periodicidade: só 7 ou 15, ponto. O pedido explicitamente
// separa os dois ("Prazo do lembrete: 7 ou 15 dias").
export function validarPrazoLembrete(valor: unknown): ResultadoValidacaoLembrete {
  if (valor === 7 || valor === 15) {
    return { ok: true, valor };
  }
  return { ok: false, erro: "O prazo do lembrete deve ser 7 ou 15 dias." };
}
