"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { LineChart as LineChartIcon, PieChart as PieChartIcon, BarChart3, Users } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { reaisDeCentavos } from "@/lib/plan-schema";
import type { PontoEvolucaoMensal, SituacaoFaturas, ReceitaPorPlano, PontoCrescimentoBase } from "@/lib/billing/dashboard-financeiro";

const CORES_PLANO = ["#2563eb", "#7c3aed", "#0d9488", "#d97706", "#db2777", "#4f46e5"];

// recharts já era a biblioteca de gráficos do projeto (Dashboard/Analytics)
// — nenhuma dependência nova adicionada nesta fase. Cada gráfico tem
// aria-hidden no <svg> (é decoração de uma tabela que existe de verdade
// logo abaixo, mesmo padrão de AnalyticsSerieContatos.tsx) e um estado
// vazio explícito quando não há nenhum valor != 0 na série.

const CORES_STATUS: Record<string, string> = {
  PAID: "#16a34a",
  OPEN: "#d97706",
  VOID: "#94a3b8",
  UNCOLLECTIBLE: "#dc2626",
};

const LABEL_STATUS: Record<string, string> = {
  PAID: "Pagas",
  OPEN: "Pendentes",
  VOID: "Anuladas",
  UNCOLLECTIBLE: "Incobráveis",
};

function reais(centavos: number): string {
  return `R$ ${reaisDeCentavos(centavos)}`;
}

function rotuloMesCurto(mes: string): string {
  const [ano, mesNum] = mes.split("-");
  const nomes = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  return `${nomes[Number(mesNum) - 1]}/${ano.slice(2)}`;
}

export function EvolucaoFinanceiraChart({ pontos }: { pontos: PontoEvolucaoMensal[] }) {
  const temDados = pontos.some((p) => p.faturadoCents > 0 || p.recebidoCents > 0);
  const dados = pontos.map((p) => ({
    rotulo: rotuloMesCurto(p.mes),
    Faturado: p.faturadoCents / 100,
    Recebido: p.recebidoCents / 100,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2">
        <LineChartIcon className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">Evolução financeira</CardTitle>
      </CardHeader>
      <CardContent>
        {!temDados ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Ainda não há faturas lançadas neste período. A série aparece conforme as faturas mensais forem
            registradas na aba Faturas.
          </p>
        ) : (
          <div className="h-64" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dados} margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, fontSize: 13 }}
                  formatter={(valor) => `R$ ${Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Faturado" fill="#2563eb" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Recebido" fill="#16a34a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SituacaoFaturasChart({ situacao }: { situacao: SituacaoFaturas }) {
  const dados = (Object.keys(situacao) as Array<keyof SituacaoFaturas>)
    .map((status) => ({ status, ...situacao[status] }))
    .filter((linha) => linha.quantidade > 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2">
        <PieChartIcon className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">Situação das faturas no mês</CardTitle>
      </CardHeader>
      <CardContent>
        {dados.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhuma fatura lançada neste mês.
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="h-48 w-48 shrink-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={dados} dataKey="quantidade" nameKey="status" innerRadius={40} outerRadius={70}>
                    {dados.map((linha) => (
                      <Cell key={linha.status} fill={CORES_STATUS[linha.status]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(valor, _nome, item) => [`${valor} fatura(s)`, LABEL_STATUS[item.payload.status]]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="text-sm space-y-1.5 flex-1 w-full">
              {dados.map((linha) => (
                <li key={linha.status} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: CORES_STATUS[linha.status] }} />
                    {LABEL_STATUS[linha.status]} ({linha.quantidade})
                  </span>
                  <span className="font-medium">{reais(linha.valorCents)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ReceitaPorPlanoChart({ planos }: { planos: ReceitaPorPlano[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2">
        <BarChart3 className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">Receita recorrente por plano</CardTitle>
      </CardHeader>
      <CardContent>
        {planos.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhuma assinatura ativa registrada ainda.
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="h-48 w-48 shrink-0" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={planos}
                    dataKey="mrrCents"
                    nameKey="planoNome"
                    innerRadius={40}
                    outerRadius={70}
                  >
                    {planos.map((plano, indice) => (
                      <Cell key={plano.planoNome} fill={CORES_PLANO[indice % CORES_PLANO.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(valor, _nome, item) => [
                      `R$ ${(Number(valor as number) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
                      (item.payload as ReceitaPorPlano).planoNome,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="text-sm space-y-1.5 flex-1 w-full">
              {planos.map((plano, indice) => (
                <li key={plano.planoNome} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CORES_PLANO[indice % CORES_PLANO.length] }}
                    />
                    <span className="truncate">
                      {plano.planoNome} ({plano.assinaturas})
                    </span>
                  </span>
                  <span className="font-medium shrink-0">
                    {reais(plano.mrrCents)} · {plano.participacaoPercentual.toFixed(0)}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CrescimentoBaseChart({ pontos }: { pontos: PontoCrescimentoBase[] }) {
  const temDados = pontos.some((p) => p.novas > 0 || p.cancelamentos > 0);
  const dados = pontos.map((p) => ({ rotulo: rotuloMesCurto(p.mes), Novas: p.novas, Cancelamentos: p.cancelamentos }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-2">
        <Users className="h-4 w-4 text-muted-foreground" />
        <CardTitle className="text-base">Crescimento da base de clientes</CardTitle>
      </CardHeader>
      <CardContent>
        {!temDados ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Ainda sem novas assinaturas ou cancelamentos registrados neste período — este indicador passou a ser
            acompanhado a partir desta fase.
          </p>
        ) : (
          <div className="h-56" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dados} margin={{ left: 0, right: 8, top: 4 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Novas" fill="#16a34a" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Cancelamentos" fill="#dc2626" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
