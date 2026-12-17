import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { resolverOrigemPublicacao } from "@/lib/platform/organization-domain";
import { PUBLIC_ORG_SLUG } from "@/lib/site-url";
import { siteConfig } from "@/lib/site-config";
import { buscarBranding } from "@/lib/branding";
import { resolverTemaEfetivo, type Tema } from "@/lib/branding/temas";

export type IdentidadeVisualLogin = {
  nome: string;
  logo: string | null;
  logoAltura: number | null;
  tema: Tema;
};

// Compartilhado pelas três telas do ciclo de acesso de /app que rodam
// SEM sessão (login, recuperar-senha, redefinir-senha/[token]) — todas
// são, pelo mesmo motivo, 100% host-agnósticas por padrão (ver
// proxy.ts): quem é a organização só se sabe DEPOIS de validar a senha,
// porque a mesma pessoa pode pertencer a mais de uma.
//
// Mesmo assim, o Host da requisição já resolve "a organização" em dois
// casos concretos — os MESMOS dois em que o site público já resolve
// hoje (next.config.ts + resolverOrigemPublicacao):
//
//   - domínio CUSTOM confirmado de uma organização específica (ex:
//     www.imobiliariax.com.br) — mostra o logo e o TEMA (cor) dela;
//   - domínio RESERVADO (canônico da plataforma, sem domínio próprio
//     nenhum) — mesmo precedente do site público (PUBLIC_ORG_SLUG):
//     mostra o logo e o tema da organização padrão desse host.
//
// Só host institucional (syntaks.com.br) ou desconhecido ficam com o
// tema padrão ("classic-blue") e sem logo — nenhum dos dois tem uma
// organização única e sem ambiguidade pra resolver.
//
// IMPORTANTE: diferente de [orgSlug]/layout.tsx (onde o tema vira
// `--primary` etc. pro SUBTREE INTEIRO da página pública), aqui o tema é
// só um VALOR devolvido — quem chama decide escopar a injeção de CSS
// vars (@/components/LogoOuTituloAcesso.tsx e cada page.tsx fazem isso
// só dentro do próprio Card, nunca no layout de /app): o resto do
// painel administrativo (depois do login) continua com a paleta fixa
// de sempre, de propósito — só estas 3 telas pré-login ganham a cor do
// tenant.
export async function resolverIdentidadeVisual(): Promise<IdentidadeVisualLogin> {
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
  const temaPadrao = resolverTemaEfetivo(null, null);
  if (!organizationId) {
    return { nome: siteConfig.nome, logo: null, logoAltura: null, tema: temaPadrao };
  }

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { name: true },
  });
  if (!organizacao) {
    return { nome: siteConfig.nome, logo: null, logoAltura: null, tema: temaPadrao };
  }

  // Consulta própria (não aninhada na de cima): OrganizationSettings é
  // tenant-scoped (@/lib/prisma.ts) — passar organizationId já dentro do
  // `where` satisfaz a guarda sem precisar de contexto de tenant (que
  // ainda não existe aqui, pré-login), mesmo padrão do resto do código.
  const [settings, branding] = await Promise.all([
    prisma.organizationSettings.findUnique({
      where: { organizationId },
      select: { logoUrl: true, logoHeight: true },
    }),
    buscarBranding(organizationId),
  ]);

  return {
    nome: organizacao.name,
    logo: settings?.logoUrl ?? null,
    logoAltura: settings?.logoHeight ?? null,
    tema: resolverTemaEfetivo(branding.themeId, branding.customTheme),
  };
}
