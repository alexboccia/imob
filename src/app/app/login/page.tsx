import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { resolverOrigemPublicacao } from "@/lib/platform/organization-domain";
import { PUBLIC_ORG_SLUG } from "@/lib/site-url";
import { siteConfig } from "@/lib/site-config";
import { LoginForm } from "./LoginForm";

// /app/login é UMA ÚNICA rota, compartilhada por toda organização da
// plataforma (ver proxy.ts: /app é 100% host-agnóstico — quem é a
// organização só se sabe DEPOIS de validar a senha, porque a mesma
// pessoa pode pertencer a mais de uma). Mesmo assim, o Host da
// requisição já resolve "a organização" em dois casos concretos — os
// MESMOS dois em que o site público já resolve hoje (next.config.ts +
// resolverOrigemPublicacao):
//
//   - domínio CUSTOM confirmado de uma organização específica (ex:
//     www.imobiliariax.com.br) — mostra o logo DELA;
//   - domínio RESERVADO (canônico da plataforma, sem domínio próprio
//     nenhum) — mesmo precedente do site público (PUBLIC_ORG_SLUG):
//     mostra o logo da organização padrão desse host.
//
// Só host institucional (syntaks.com.br) ou desconhecido ficam sem logo
// — nenhum dos dois tem uma organização única e sem ambiguidade pra
// resolver (o institucional é o site do próprio SaaS, não de um
// tenant; desconhecido é, por definição, nenhuma organização
// confirmada).
export async function resolverIdentidadeVisual(): Promise<{
  nome: string;
  logo: string | null;
  logoAltura: number | null;
}> {
  const hostBruto = (await headers()).get("host");
  const origem = await resolverOrigemPublicacao(hostBruto);

  let organizationId: string | null = null;
  if (origem.tipo === "custom") {
    organizationId = origem.organizationId;
  } else if (origem.tipo === "global") {
    const padrao = await prisma.organization.findUnique({
      where: { slug: PUBLIC_ORG_SLUG },
      select: { id: true },
    });
    organizationId = padrao?.id ?? null;
  }
  if (!organizationId) return { nome: siteConfig.nome, logo: null, logoAltura: null };

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  if (!organizacao) return { nome: siteConfig.nome, logo: null, logoAltura: null };

  // Consulta própria (não aninhada na de cima): OrganizationSettings é
  // tenant-scoped (@/lib/prisma.ts) — passar organizationId já dentro do
  // `where` satisfaz a guarda sem precisar de contexto de tenant (que
  // ainda não existe aqui, pré-login), mesmo padrão do resto do código.
  const settings = await prisma.organizationSettings.findUnique({
    where: { organizationId },
    select: { logoUrl: true, logoHeight: true },
  });

  return {
    nome: organizacao.name,
    logo: settings?.logoUrl ?? null,
    logoAltura: settings?.logoHeight ?? null,
  };
}

export default async function LoginPage() {
  const { nome, logo, logoAltura } = await resolverIdentidadeVisual();
  return <LoginForm nome={nome} logo={logo} logoAltura={logoAltura} />;
}
