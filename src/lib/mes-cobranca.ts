// Mês de cobrança como string "YYYY-MM" — nunca um Date solto pra
// representar "um mês inteiro", que ambiguaria fuso (o mesmo instante
// pode cair em meses civis diferentes dependendo do timezone). Os
// limites de cada mês são sempre calculados em UTC, de propósito: dueDate
// é um rótulo de calendário administrativo ("fatura de dezembro"), não um
// instante que precise respeitar o fuso da organização.

const REGEX_MES = /^\d{4}-\d{2}$/;

export function mesValido(mes: string): boolean {
  if (!REGEX_MES.test(mes)) return false;
  const mesIndex = Number(mes.slice(5, 7));
  return mesIndex >= 1 && mesIndex <= 12;
}

export function mesAtual(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}`;
}

export function intervaloDoMes(mes: string): { inicio: Date; fim: Date } {
  const ano = Number(mes.slice(0, 4));
  const mesIndex = Number(mes.slice(5, 7)) - 1;
  return {
    inicio: new Date(Date.UTC(ano, mesIndex, 1)),
    fim: new Date(Date.UTC(ano, mesIndex + 1, 1)),
  };
}

function formatarMes(data: Date): string {
  return `${data.getUTCFullYear()}-${String(data.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function mesAnterior(mes: string): string {
  const { inicio } = intervaloDoMes(mes);
  return formatarMes(new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth() - 1, 1)));
}

export function proximoMes(mes: string): string {
  const { fim } = intervaloDoMes(mes);
  return formatarMes(fim);
}

export function rotuloMes(mes: string): string {
  const { inicio } = intervaloDoMes(mes);
  return inicio.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}
