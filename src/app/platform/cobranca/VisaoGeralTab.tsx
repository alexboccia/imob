import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  Wallet,
  Clock,
  AlertTriangle,
  Percent,
  Receipt,
  Users,
  UserPlus,
  UserMinus,
  Activity,
  Ticket,
  CalendarClock,
  FileText,
  ShieldAlert,
  BarChart3,
} from "lucide-react";
import {
  buscarIndicadoresFinanceiros,
  buscarEvolucaoFinanceira,
  buscarSituacaoFaturas,
  buscarReceitaPorPlano,
  buscarCrescimentoBase,
} from "@/lib/billing/dashboard-financeiro";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { formatarDataCalendario, mesAtual } from "@/lib/mes-cobranca";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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

// Fase 150.1 — os 4 indicadores que mais importam pro dia a dia (receita
// recorrente, o que entrou, o que está pendente, o que está vencido)
// ganham destaque visual (cor, ícone, card maior) e viram ATALHO: cada um
// navega direto pro registro correspondente, nunca só decoração.
function CardHero({
  titulo,
  valor,
  icone: Icone,
  tom,
  href,
}: {
  titulo: string;
  valor: string;
  icone: React.ComponentType<{ className?: string }>;
  tom: "azul" | "verde" | "amber" | "vermelho";
  href: string;
}) {
  const estilos = {
    azul: "border-blue-200 bg-blue-50/50 text-blue-700",
    verde: "border-green-200 bg-green-50/50 text-green-700",
    amber: "border-amber-200 bg-amber-50/50 text-amber-700",
    vermelho: "border-red-200 bg-red-50/50 text-red-700",
  }[tom];

  return (
    <Link href={href} className={cn("rounded-xl border p-4 transition hover:shadow-sm block", estilos)}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide opacity-80">{titulo}</p>
        <Icone className="h-4 w-4 opacity-70" />
      </div>
      <p className="text-2xl font-bold mt-1">{valor}</p>
    </Link>
  );
}

// Indicadores secundários: compactos (ícone + rótulo pequeno + valor),
// pra caber os 8 restantes sem competir visualmente com os 4 hero acima.
function CardCompacto({
  titulo,
  valor,
  icone: Icone,
  href,
}: {
  titulo: string;
  valor: string;
  icone: React.ComponentType<{ className?: string }>;
  href?: string;
}) {
  const conteudo = (
    <div className="flex items-center gap-2.5 rounded-lg border p-2.5 h-full">
      <Icone className="h-4 w-4 text-muted-foreground shrink-0" />
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground leading-tight truncate">{titulo}</p>
        <p className="text-sm font-semibold leading-tight">{valor}</p>
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block transition hover:bg-muted/50 rounded-lg">
      {conteudo}
    </Link>
  ) : (
    conteudo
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

  const ehMesAtual = mes === mesAtual();

  return (
    <div className="space-y-5">
      {/* Atalhos operacionais — pular direto pra ação mais comum sem passar pelas abas */}
      <div className="flex flex-wrap gap-2">
        <Link href={`/platform/cobranca?tab=faturas&mes=${mes}`} className={cn(buttonVariants({ variant: "default", size: "sm" }))}>
          <Receipt className="h-3.5 w-3.5" />
          Lançar faturas do mês
        </Link>
        <Link href={`/platform/cobranca?tab=inadimplencia`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          <ShieldAlert className="h-3.5 w-3.5" />
          Ver inadimplência
        </Link>
        <Link href={`/platform/cobranca?tab=relatorios`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          <FileText className="h-3.5 w-3.5" />
          Gerar relatório
        </Link>
      </div>

      {/* Hero: os 4 indicadores de maior atenção imediata */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <CardHero titulo="MRR" valor={reais(indicadores.mrrCents)} icone={DollarSign} tom="azul" href="/platform/cobranca?tab=assinaturas" />
        <CardHero
          titulo="Recebido no mês"
          valor={reais(indicadores.recebidoMesCents)}
          icone={Wallet}
          tom="verde"
          href={`/platform/cobranca?tab=relatorios&status=PAID&inicio=${mes}-01`}
        />
        <CardHero
          titulo="Em aberto no mês"
          valor={reais(indicadores.emAbertoMesCents)}
          icone={Clock}
          tom="amber"
          href={`/platform/cobranca?tab=faturas&mes=${mes}`}
        />
        <CardHero
          titulo="Vencido (inadimplência)"
          valor={reais(indicadores.vencidoTotalCents)}
          icone={AlertTriangle}
          tom="vermelho"
          href="/platform/cobranca?tab=inadimplencia"
        />
      </div>

      {/* Gráficos logo após o hero — mais perto do topo, como pedido */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EvolucaoFinanceiraChart pontos={evolucao6m} />
        <SituacaoFaturasChart situacao={situacao} />
        <ReceitaPorPlanoChart planos={receitaPorPlano} />
        <CrescimentoBaseChart pontos={crescimento6m} />
      </div>

      {/* Indicadores secundários — compactados numa grade densa */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <CardCompacto titulo="ARR" valor={reais(indicadores.arrCents)} icone={TrendingUp} />
        <CardCompacto titulo="Taxa de inadimplência" valor={percentual(indicadores.taxaInadimplenciaPercentual)} icone={Percent} href="/platform/cobranca?tab=inadimplencia" />
        <CardCompacto titulo="Taxa de recebimento" valor={percentual(indicadores.taxaRecebimentoPercentual)} icone={Percent} />
        <CardCompacto titulo="Ticket médio" valor={reais(indicadores.ticketMedioCents)} icone={Ticket} />
        <CardCompacto titulo="Assinaturas ativas" valor={String(indicadores.assinaturasAtivas)} icone={Users} href="/platform/cobranca?tab=assinaturas" />
        <CardCompacto titulo="Novas no mês" valor={String(indicadores.novasAssinaturasMes)} icone={UserPlus} />
        <CardCompacto titulo="Cancelamentos no mês" valor={String(indicadores.cancelamentosMes)} icone={UserMinus} />
        <CardCompacto titulo="Churn" valor={percentual(indicadores.churnPercentual)} icone={Activity} />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <CalendarClock className="h-4 w-4 text-muted-foreground" />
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
                    <Badge variant="outline">{formatarDataCalendario(item.dataISO)}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {!ehMesAtual && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <BarChart3 className="h-3.5 w-3.5" />
          Exibindo o mês selecionado na navegação acima, não o mês atual.
        </p>
      )}
    </div>
  );
}
