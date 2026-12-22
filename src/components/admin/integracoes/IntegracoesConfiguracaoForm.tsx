import { Share2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { listarProvedores } from "@/lib/integracoes/provedores";
import { LinhaIntegracao } from "./LinhaIntegracao";
import type { IntegracaoOrganizacao } from "@/app/app/configuracoes/integracoes-actions";

// Fase 148 — uma LinhaIntegracao (client component) por portal do
// catálogo fixo: cada uma tem seu próprio useActionState/<form>, então
// salvar um portal nunca reenvia nem valida os outros quatro.
export function IntegracoesConfiguracaoForm({
  integracoes,
}: {
  integracoes: IntegracaoOrganizacao[];
}) {
  const porProvider = new Map(integracoes.map((i) => [i.provider, i]));

  return (
    <section id="secao-integracoes" className="min-w-0 scroll-mt-20 space-y-4">
      <CabecalhoSecao
        icone={Share2}
        titulo="Integrações com portais imobiliários"
        descricao="Divulgue seus imóveis automaticamente em portais externos gratuitos, sem recadastrar nada."
        tom="azul"
      />
      <Card>
        <CardContent className="space-y-4">
          {listarProvedores().map((provedor) => {
            const config = porProvider.get(provedor.id);
            if (!config) return null;
            return <LinhaIntegracao key={provedor.id} provedor={provedor} config={config} />;
          })}
        </CardContent>
      </Card>
    </section>
  );
}
