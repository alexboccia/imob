import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

type OrganizationSettings = {
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  instagram: string | null;
  facebook: string | null;
  youtube: string | null;
  linkedin: string | null;
} | null;

type Organization = {
  name: string;
  slug: string;
  cnpj: string | null;
  createdAt: Date;
  settings: OrganizationSettings;
};

function Linha({ label, valor }: { label: string; valor: string | null }) {
  return (
    <div className="flex items-center justify-between text-sm py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{valor || "—"}</span>
    </div>
  );
}

// Fase 151.2 — Dados cadastrais: só campos que JÁ existem no schema
// (Organization.cnpj, OrganizationSettings). O brief pede também razão
// social, responsáveis e endereço estruturado — nenhum desses campos
// existe hoje em Organization/OrganizationSettings. Inventar uma
// migration nova só para esta subfase contrariaria a seção 12 do brief
// ("Verifique se a estrutura existente já atende... antes de qualquer
// migration") sem um pedido de negócio concreto por trás; fica
// registrado como pendência explícita (ver 00-RELATORIO-FINAL.md).
export function DadosCadastraisTab({ organization }: { organization: Organization }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Dados cadastrais</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 divide-y">
        <Linha label="Nome comercial" valor={organization.name} />
        <Linha label="Slug" valor={organization.slug} />
        <Linha label="CNPJ" valor={organization.cnpj} />
        <Linha label="Telefone" valor={organization.settings?.phone ?? null} />
        <Linha label="E-mail de contato" valor={organization.settings?.email ?? null} />
        <Linha label="WhatsApp" valor={organization.settings?.whatsapp ?? null} />
        <Linha label="Instagram" valor={organization.settings?.instagram ?? null} />
        <Linha label="Facebook" valor={organization.settings?.facebook ?? null} />
        <Linha label="YouTube" valor={organization.settings?.youtube ?? null} />
        <Linha label="LinkedIn" valor={organization.settings?.linkedin ?? null} />
        <Linha label="Criada em" valor={organization.createdAt.toLocaleDateString("pt-BR")} />
      </CardContent>
    </Card>
  );
}
