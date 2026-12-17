import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { resolverOrigemPublicacao } from "@/lib/platform/organization-domain";
import { siteConfig } from "@/lib/site-config";
import { LoginForm } from "./LoginForm";

// /app/login é UMA ÚNICA rota, compartilhada por toda organização da
// plataforma (ver proxy.ts: /app é 100% host-agnóstico — quem é a
// organização só se sabe DEPOIS de validar a senha, porque a mesma
// pessoa pode pertencer a mais de uma). Então não existe "a organização
// desta página" em geral — existe só quando o Host da requisição é um
// domínio CUSTOM já confirmado de uma organização específica (ex:
// www.imobiliariax.com.br): nesse caso, e só nesse, mostramos o logo
// dela. Host reservado (domínio canônico da plataforma, sem domínio
// próprio) continua neutro — várias organizações sem domínio próprio
// dividem o mesmo host, não há logo correto pra escolher entre elas.
export async function resolverIdentidadeVisual(): Promise<{
  nome: string;
  logo: string | null;
  logoAltura: number | null;
}> {
  const hostBruto = (await headers()).get("host");
  const origem = await resolverOrigemPublicacao(hostBruto);

  if (origem.tipo !== "custom") {
    return { nome: siteConfig.nome, logo: null, logoAltura: null };
  }

  const organizacao = await prisma.organization.findUnique({
    where: { id: origem.organizationId },
    select: { name: true },
  });
  if (!organizacao) return { nome: siteConfig.nome, logo: null, logoAltura: null };

  // Consulta própria (não aninhada na de cima): OrganizationSettings é
  // tenant-scoped (@/lib/prisma.ts) — passar organizationId já dentro do
  // `where` satisfaz a guarda sem precisar de contexto de tenant (que
  // ainda não existe aqui, pré-login), mesmo padrão do resto do código.
  const settings = await prisma.organizationSettings.findUnique({
    where: { organizationId: origem.organizationId },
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
