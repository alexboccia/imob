import Link from "next/link";
import {
  buscarIndicadoresFinanceiros,
  buscarEvolucaoFinanceira,
  buscarSituacaoFaturas,
  buscarReceitaPorPlano,
  buscarCrescimentoBase,
} from "@/lib/billing/dashboard-financeiro";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  EvolucaoFinanceiraChart,
  SituacaoFaturasChart,
  ReceitaPorPlanoChart,
  CrescimentoBaseChart,
} from "./GraficosFinanceiros";

function reais(centavos: number | null): string {
  return centavos != null ? `R$ ${reaisDeCentavos(centavos)}` : "—";
}

function percentual(valor: number | null): string {
  return valor != null ? `${valor.toFixed(1)}%` : "—";
}

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

function CardIndicador({
  titulo,
  valor,
  tom,
}: {
  titulo: string;
  valor: string;
  tom?: "verde" | "amber" | "vermelho";
}) {
  const cor = tom === "verde" ? "text-green-600" : tom === "amber" ? "text-amber-600" : tom === "vermelho" ? "text-red-600" : "";
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm text-muted-foreground font-normal">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className={`text-2xl font-semibold ${cor}`}>{valor}</p>
      </CardContent>
    </Card>
  );
}

export async function VisaoGeralTab({ mes }: { mes: string }) {
  const [indicadores, evolucao6m, situacao, receitaPorPlano, crescimento6m] = await Promise.all([
    buscarIndicadoresFinanceiros(mes),
    buscarEvolucaoFinanceira(mes, 6),
    buscarSituacaoFaturas(mes),
    buscarReceitaPorPlano(),
    buscarCrescimentoBase(mes, 6),
  ]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <CardIndicador titulo="MRR (receita recorrente)" valor={reais(indicadores.mrrCents)} />
        <CardIndicador titulo="ARR (projeção anual)" valor={reais(indicadores.arrCents)} />
        <CardIndicador titulo="Faturado no mês" valor={reais(indicadores.faturadoMesCents)} />
        <CardIndicador titulo="Recebido no mês" valor={reais(indicadores.recebidoMesCents)} tom="verde" />
        <CardIndicador titulo="Em aberto no mês" valor={reais(indicadores.emAbertoMesCents)} tom="amber" />
        <CardIndicador titulo="Vencido (total)" valor={reais(indicadores.vencidoTotalCents)} tom="vermelho" />
        <CardIndicador titulo="Taxa de inadimplência" valor={percentual(indicadores.taxaInadimplenciaPercentual)} />
        <CardIndicador titulo="Taxa de recebimento" valor={percentual(indicadores.taxaRecebimentoPercentual)} />
        <CardIndicador titulo="Ticket médio" valor={reais(indicadores.ticketMedioCents)} />
        <CardIndicador titulo="Assinaturas ativas" valor={String(indicadores.assinaturasAtivas)} />
        <CardIndicador titulo="Novas assinaturas no mês" valor={String(indicadores.novasAssinaturasMes)} tom="verde" />
        <CardIndicador titulo="Cancelamentos no mês" valor={String(indicadores.cancelamentosMes)} tom="vermelho" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Próximas cobranças</CardTitle>
        </CardHeader>
        <CardContent>
          {indicadores.proximasCobrancas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma assinatura ativa com data de renovação registrada.</p>
          ) : (
            <ul className="divide-y text-sm">
              {indicadores.proximasCobrancas.map((item) => (
                <li key={item.organizationId} className="flex items-center justify-between py-2">
                  <Link href={`/platform/organizations/${item.organizationId}`} className="hover:underline">
                    {item.organizationName}
                  </Link>
                  <span className="flex items-center gap-2">
                    {item.valorCents != null && <span className="font-medium">{reais(item.valorCents)}</span>}
                    <Badge variant="outline">{formatarData(item.dataISO)}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EvolucaoFinanceiraChart pontos={evolucao6m} />
        <SituacaoFaturasChart situacao={situacao} />
        <ReceitaPorPlanoChart planos={receitaPorPlano} />
        <CrescimentoBaseChart pontos={crescimento6m} />
      </div>
    </div>
  );
}
