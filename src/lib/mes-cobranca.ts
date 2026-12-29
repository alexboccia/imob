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

// Fase 150.1 — causa raiz de uma divergência real de um dia (24/01/2027
// virou 23/01/2027 na Central Financeira): currentPeriodEnd/currentPeriodStart/
// dueDate nascem de <input type="date"> ("2027-01-24"), que o browser e o
// `new Date(...)` sempre interpretam como meia-noite UTC daquele dia —
// é um RÓTULO DE CALENDÁRIO (a pessoa digitou um dia, não um instante),
// nunca um instante que precise respeitar o fuso da organização. Formatar
// esse valor com timeZone: "America/Sao_Paulo" (UTC-3) subtrai 3 horas de
// uma meia-noite UTC e cai no dia anterior — exatamente o bug relatado.
// A correção é sempre ler de volta em UTC, recuperando o mesmo dia que
// foi digitado, independente do fuso do servidor ou de quem lê a tela.
// Nunca usar esta função pra um INSTANTE real (ex: createdAt de um log).
export function formatarDataCalendario(valor: Date | string | null): string {
  if (!valor) return "—";
  const data = typeof valor === "string" ? new Date(valor) : valor;
  return data.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

// "Hoje" como rótulo de calendário em America/Sao_Paulo — não
// new Date().toISOString().slice(0, 10), que daria o dia em UTC (ex: às
// 22h de Brasília já é madrugada do dia seguinte em UTC, registraria o
// pagamento um dia à frente do que realmente é "hoje" pra quem está
// operando o sistema no Brasil). en-CA é o truque padrão pra Intl
// devolver direto no formato YYYY-MM-DD.
export function hojeEmSaoPauloComoDataUTC(): Date {
  const hojeBR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return new Date(hojeBR);
}
