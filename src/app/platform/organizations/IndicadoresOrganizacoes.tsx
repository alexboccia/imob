import {
  Building2,
  CheckCircle2,
  XCircle,
  FlaskConical,
  Briefcase,
  CreditCard,
  UserPlus,
  Users,
  Home,
  Globe,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { IndicadoresOrganizacoes } from "@/lib/platform/organizations-dashboard";

// Fase 151.1 — mesmo padrão visual aprovado na Central Financeira
// (Fase 150.1): poucos cards "hero" em destaque, o resto compacto.
// Nenhum indicador aqui é editável/clicável nesta subfase (fica para
// 151.5, quando a ficha individual e os filtros avançados já existirem
// para todos os destinos).

const TONS = {
  azul: "border-blue-200 bg-blue-50 text-blue-900",
  verde: "border-green-200 bg-green-50 text-green-900",
  amber: "border-amber-200 bg-amber-50 text-amber-900",
  roxo: "border-purple-200 bg-purple-50 text-purple-900",
} as const;

function CardHero({
  tom,
  icone: Icone,
  label,
  valor,
}: {
  tom: keyof typeof TONS;
  icone: typeof Building2;
  label: string;
  valor: number;
}) {
  return (
    <Card className={TONS[tom]}>
      <CardContent className="flex items-center gap-3 py-4">
        <Icone className="h-8 w-8 shrink-0 opacity-70" />
        <div>
          <p className="text-xs font-medium opacity-80">{label}</p>
          <p className="text-2xl font-semibold">{valor}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function CardCompacto({
  icone: Icone,
  label,
  valor,
}: {
  icone: typeof Building2;
  label: string;
  valor: number;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-2 py-3">
        <Icone className="h-4 w-4 shrink-0 text-muted-foreground" />
        <div>
          <p className="text-[11px] text-muted-foreground leading-tight">{label}</p>
          <p className="text-base font-semibold leading-tight">{valor}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function IndicadoresOrganizacoes({ dados }: { dados: IndicadoresOrganizacoes }) {
  return (
    <div className="mb-6 space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CardHero tom="azul" icone={Building2} label="Total de organizações" valor={dados.totalOrganizacoes} />
        <CardHero tom="verde" icone={Briefcase} label="Organizações comerciais" valor={dados.organizacoesComerciais} />
        <CardHero tom="roxo" icone={CreditCard} label="Assinaturas ativas" valor={dados.clientesComAssinaturaAtiva} />
        <CardHero tom="amber" icone={AlertTriangle} label="Com pendências" valor={dados.organizacoesComPendencias} />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <CardCompacto icone={CheckCircle2} label="Ativas" valor={dados.organizacoesAtivas} />
        <CardCompacto icone={XCircle} label="Suspensas" valor={dados.organizacoesSuspensas} />
        <CardCompacto icone={FlaskConical} label="Demo" valor={dados.organizacoesDemo} />
        <CardCompacto icone={UserPlus} label="Novas no mês" valor={dados.novasOrganizacoesMes} />
        <CardCompacto icone={Users} label="Usuários cadastrados" valor={dados.totalUsuarios} />
        <CardCompacto icone={Home} label="Imóveis cadastrados" valor={dados.totalImoveis} />
        <CardCompacto icone={Globe} label="Domínios ativos" valor={dados.dominiosAtivos} />
      </div>
    </div>
  );
}
