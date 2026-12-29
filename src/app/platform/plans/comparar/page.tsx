import Link from "next/link";
import { Check, X } from "lucide-react";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { buscarPlanosParaComparar } from "@/lib/platform/comparador-planos";

function LinhaLimite({
  label,
  planos,
  valor,
}: {
  label: string;
  planos: Awaited<ReturnType<typeof buscarPlanosParaComparar>>["planos"];
  valor: (planoId: string) => number | null;
}) {
  return (
    <tr className="border-b">
      <td className="py-2 pr-4 text-sm text-muted-foreground">{label}</td>
      {planos.map((p) => (
        <td key={p.id} className="py-2 px-4 text-center text-sm font-medium">
          {valor(p.id) === null ? "Ilimitado" : valor(p.id)}
        </td>
      ))}
    </tr>
  );
}

// Fase 152.2 — Comparador de planos: matriz dinâmica a partir dos
// relacionamentos reais de cada Plan (planLimits, planModules.module),
// nunca uma tabela estática copiada da página comercial. Tabela com
// rolagem horizontal em telas pequenas (overflow-x-auto) — é a forma
// mais honesta de apresentar uma matriz com muitas colunas em mobile,
// sem truncar nem decidir arbitrariamente quais planos "cabem".
export default async function CompararPlanosPage() {
  await requirePlatformOperator();
  const { planos, modulosCatalogo } = await buscarPlanosParaComparar();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Comparar planos</h1>
          <p className="text-sm text-muted-foreground">
            Matriz montada a partir da configuração real de cada plano — nunca presumida pelo nome comercial.
          </p>
        </div>
        <Link href="/platform/plans" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Voltar
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b">
              <th className="py-2 pr-4 text-left text-sm font-medium text-muted-foreground">Recurso</th>
              {planos.map((p) => (
                <th key={p.id} className="py-2 px-4 text-center">
                  <div className="font-semibold">{p.name}</div>
                  {!p.active && <div className="text-xs text-muted-foreground">(indisponível)</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b bg-muted/30">
              <td className="py-2 pr-4 text-sm font-medium">Mensalidade</td>
              {planos.map((p) => (
                <td key={p.id} className="py-2 px-4 text-center text-sm font-semibold">
                  {p.priceMonthlyCents != null ? `R$ ${reaisDeCentavos(p.priceMonthlyCents)}` : "—"}
                </td>
              ))}
            </tr>
            <tr className="border-b">
              <td className="py-2 pr-4 text-sm text-muted-foreground">Período de avaliação</td>
              {planos.map((p) => (
                <td key={p.id} className="py-2 px-4 text-center text-sm">
                  {p.isTrial && p.trialDays != null ? `${p.trialDays} dias` : "—"}
                </td>
              ))}
            </tr>
            <LinhaLimite label="Imóveis ativos" planos={planos} valor={(id) => planos.find((p) => p.id === id)!.limites.PROPERTIES} />
            <LinhaLimite
              label="Fotos por imóvel"
              planos={planos}
              valor={(id) => planos.find((p) => p.id === id)!.limites.PHOTOS_PER_PROPERTY}
            />
            <LinhaLimite label="Usuários" planos={planos} valor={(id) => planos.find((p) => p.id === id)!.limites.USERS} />
            <LinhaLimite
              label="Clientes CRM"
              planos={planos}
              valor={(id) => planos.find((p) => p.id === id)!.limites.CRM_CLIENTS}
            />
            <tr className="border-b">
              <td className="py-2 pr-4 text-xs text-muted-foreground" colSpan={planos.length + 1}>
                Armazenamento: nenhum plano tem esse limite configurado hoje (ver Fase 151.3 — sem métrica confiável
                de bytes por organização).
              </td>
            </tr>
            <tr>
              <td className="pt-4 pb-1 pr-4 text-sm font-medium" colSpan={planos.length + 1}>
                Módulos e funcionalidades
              </td>
            </tr>
            {modulosCatalogo.map((modulo) => (
              <tr key={modulo.code} className="border-b">
                <td className="py-2 pr-4 text-sm text-muted-foreground">{modulo.name}</td>
                {planos.map((p) => (
                  <td key={p.id} className="py-2 px-4 text-center">
                    {p.modulos[modulo.code] ? (
                      <Check className="inline h-4 w-4 text-green-600" aria-label="Incluído" />
                    ) : (
                      <X className="inline h-4 w-4 text-muted-foreground" aria-label="Não incluído" />
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="pt-3 text-xs text-muted-foreground" colSpan={planos.length + 1}>
                Validação periódica de imóveis (Fase 145): disponível para qualquer organização, configurada por ela
                mesma — não depende do plano contratado, por isso não aparece como módulo nesta matriz.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
