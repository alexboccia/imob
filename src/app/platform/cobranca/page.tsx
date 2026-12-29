import Link from "next/link";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { mesAtual, mesValido, mesAnterior, proximoMes, rotuloMes } from "@/lib/mes-cobranca";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { TabsNav, abaValida } from "./TabsNav";
import { VisaoGeralTab } from "./VisaoGeralTab";
import { AssinaturasTab } from "./AssinaturasTab";
import { FaturasTab } from "./FaturasTab";
import { InadimplenciaTab } from "./InadimplenciaTab";
import { RelatoriosTab } from "./RelatoriosTab";

// Central Financeira (Fase 150) — Platform Admin.
//
// Leitura exclusiva aos operadores autenticados (requirePlatformOperator,
// já checado no layout e de novo aqui por defesa em profundidade, mesmo
// padrão do resto de /platform). Nenhuma ação financeira (lançar/marcar
// paga/anular/lote) fica disponível pra quem não tem PAPEIS_PLATAFORMA_TUDO
// — isso é reforçado nas Server Actions (./actions.ts), nunca só
// escondendo o botão aqui: esconder sem bloquear no backend não é
// segurança.
export default async function CobrancaDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    mes?: string;
    inicio?: string;
    fim?: string;
    organizationId?: string;
    planId?: string;
    status?: string;
  }>;
}) {
  const operador = await requirePlatformOperator();
  const params = await searchParams;
  const aba = abaValida(params.tab);
  const mes = params.mes && mesValido(params.mes) ? params.mes : mesAtual();
  const podeEditar = temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Central Financeira</h1>
          <p className="text-sm text-muted-foreground capitalize">{rotuloMes(mes)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/platform/cobranca?tab=${aba}&mes=${mesAnterior(mes)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            ← Mês anterior
          </Link>
          <Link href={`/platform/cobranca?tab=${aba}&mes=${mesAtual()}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Mês atual
          </Link>
          <Link
            href={`/platform/cobranca?tab=${aba}&mes=${proximoMes(mes)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Próximo mês →
          </Link>
        </div>
      </div>

      <TabsNav abaAtual={aba} mes={mes} />

      {!podeEditar && (
        <p className="text-xs text-muted-foreground">
          Seu papel de operador permite apenas visualizar — lançar, marcar como paga ou anular faturas exige o papel
          de acesso total.
        </p>
      )}

      {aba === "visao-geral" && <VisaoGeralTab mes={mes} />}
      {aba === "assinaturas" && <AssinaturasTab />}
      {aba === "faturas" && <FaturasTab mes={mes} />}
      {aba === "inadimplencia" && <InadimplenciaTab />}
      {aba === "relatorios" && (
        <RelatoriosTab
          filtros={{
            inicio: params.inicio,
            fim: params.fim,
            organizationId: params.organizationId,
            planId: params.planId,
            status: params.status,
          }}
        />
      )}

      <p className="text-xs text-muted-foreground">
        Registro manual — não há gateway de pagamento integrado. Lançar e marcar faturas aqui não cobra nem envia
        nada ao cliente sozinho. Organizações Demo nunca entram em nenhum número de receita real.
      </p>
    </div>
  );
}
