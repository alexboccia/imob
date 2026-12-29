import { Layers, CheckCircle2, XCircle, Building2, CreditCard, DollarSign, TrendingUp, Trophy, FlaskConical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { reaisDeCentavos } from "@/lib/plan-schema";
import type { IndicadoresPlanos as Dados } from "@/lib/platform/plans-dashboard";

// Fase 152.1 — mesmo padrão visual aprovado nas Fases 150.1/151.1:
// poucos cards "hero" em destaque (MRR/ARR, mesma cor de sempre pros
// indicadores financeiros), o resto compacto.
const TONS = {
  azul: "border-blue-200 bg-blue-50 text-blue-900",
  verde: "border-green-200 bg-green-50 text-green-900",
  roxo: "border-purple-200 bg-purple-50 text-purple-900",
} as const;

function CardHero({
  tom,
  icone: Icone,
  label,
  valor,
}: {
  tom: keyof typeof TONS;
  icone: typeof Layers;
  label: string;
  valor: string;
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
  icone: typeof Layers;
  label: string;
  valor: string;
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

export function IndicadoresPlanos({ dados }: { dados: Dados }) {
  return (
    <div className="mb-6 space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CardHero tom="azul" icone={Building2} label="Organizações vinculadas" valor={String(dados.organizacoesVinculadas)} />
        <CardHero tom="roxo" icone={CreditCard} label="Assinaturas comerciais ativas" valor={String(dados.assinaturasComerciaisAtivas)} />
        <CardHero tom="verde" icone={DollarSign} label="MRR" valor={`R$ ${reaisDeCentavos(dados.mrrCents)}`} />
        <CardHero tom="verde" icone={TrendingUp} label="ARR" valor={`R$ ${reaisDeCentavos(dados.arrCents)}`} />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <CardCompacto icone={Layers} label="Total de planos" valor={String(dados.totalPlanos)} />
        <CardCompacto icone={CheckCircle2} label="Disponíveis" valor={String(dados.planosDisponiveis)} />
        <CardCompacto icone={XCircle} label="Indisponíveis" valor={String(dados.planosIndisponiveis)} />
        <CardCompacto icone={FlaskConical} label="Em avaliação (trial)" valor={String(dados.organizacoesEmAvaliacao)} />
        <CardCompacto
          icone={Building2}
          label="Mais organizações"
          valor={dados.planoComMaisOrganizacoes ? dados.planoComMaisOrganizacoes.nome : "—"}
        />
        <CardCompacto
          icone={Trophy}
          label="Maior receita"
          valor={dados.planoComMaiorReceita ? dados.planoComMaiorReceita.nome : "—"}
        />
      </div>
    </div>
  );
}
