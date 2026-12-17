import { test, expect, afterEach, vi } from "vitest";

const hostAtual = vi.hoisted(() => ({ valor: null as string | null }));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers(hostAtual.valor ? { host: hostAtual.valor } : {})),
}));

// PUBLIC_ORG_SLUG é lido uma vez, em módulo, por @/lib/site-url — mockado
// aqui pra um slug só deste arquivo de teste, nunca o "e2e-org-a" real
// (process.env.PUBLIC_ORG_SLUG em .env.test), que é fixture persistente
// compartilhada com outros testes/Playwright e não deve ser mutada.
const SLUG_PADRAO_TESTE = vi.hoisted(() => "org-padrao-login-teste");
vi.mock("@/lib/site-url", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("@/lib/site-url")>();
  return { ...original, PUBLIC_ORG_SLUG: SLUG_PADRAO_TESTE };
});

import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import { siteConfig } from "@/lib/site-config";
import { resolverIdentidadeVisual } from "@/lib/identidade-visual-login";

// =======================================================================
// Logo na tela de /app/login — "a organização desta página" só existe em
// dois casos (ver comentário em page.tsx, mesmo precedente do site
// público): domínio CUSTOM confirmado de uma organização específica, ou
// domínio RESERVADO (resolve pra PUBLIC_ORG_SLUG). Host institucional ou
// desconhecido ficam com a marca genérica.
// =======================================================================

type Cenario = Awaited<ReturnType<typeof criarCenario>>;
const cenarios: Cenario[] = [];

afterEach(async () => {
  hostAtual.valor = null;
  while (cenarios.length) await cenarios.pop()!.destruir();
});

async function novoCenario(): Promise<Cenario> {
  const cenario = await criarCenario();
  cenarios.push(cenario);
  return cenario;
}

test("domínio CUSTOM e ATIVO: mostra nome e logo da organização dona dele", async () => {
  const cenario = await novoCenario();
  await prisma.organizationDomain.create({
    data: {
      organizationId: cenario.organization.id,
      hostname: "www.imobiliaria-logo-teste.test",
      type: "CUSTOM",
      status: "ACTIVE",
      verificationToken: "token-logo-teste",
    },
  });
  await prisma.organizationSettings.create({
    data: {
      organizationId: cenario.organization.id,
      logoUrl: "https://cdn.example.test/logo.png",
      logoHeight: 56,
    },
  });

  hostAtual.valor = "www.imobiliaria-logo-teste.test";
  const resultado = await resolverIdentidadeVisual();
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: cenario.organization.id },
  });

  expect(resultado).toEqual({
    nome: org.name,
    logo: "https://cdn.example.test/logo.png",
    logoAltura: 56,
  });
});

test("domínio CUSTOM confirmado mas sem logo configurado: nome da org, logo null", async () => {
  const cenario = await novoCenario();
  await prisma.organizationDomain.create({
    data: {
      organizationId: cenario.organization.id,
      hostname: "www.sem-logo-teste.test",
      type: "CUSTOM",
      status: "ACTIVE",
      verificationToken: "token-sem-logo-teste",
    },
  });

  hostAtual.valor = "www.sem-logo-teste.test";
  const resultado = await resolverIdentidadeVisual();
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: cenario.organization.id },
  });

  expect(resultado).toEqual({ nome: org.name, logo: null, logoAltura: null });
});

test("domínio PENDING (ainda não confirmado) não revela logo de ninguém", async () => {
  const cenario = await novoCenario();
  await prisma.organizationDomain.create({
    data: {
      organizationId: cenario.organization.id,
      hostname: "www.pendente-teste.test",
      type: "CUSTOM",
      status: "PENDING",
      verificationToken: "token-pendente-teste",
    },
  });
  await prisma.organizationSettings.create({
    data: { organizationId: cenario.organization.id, logoUrl: "https://cdn.example.test/logo.png" },
  });

  hostAtual.valor = "www.pendente-teste.test";
  const resultado = await resolverIdentidadeVisual();

  expect(resultado).toEqual({ nome: siteConfig.nome, logo: null, logoAltura: null });
});

test("host RESERVADO (domínio canônico, sem domínio próprio nenhum): mostra o logo da organização padrão (PUBLIC_ORG_SLUG)", async () => {
  const cenario = await novoCenario();
  await prisma.organization.update({
    where: { id: cenario.organization.id },
    data: { slug: SLUG_PADRAO_TESTE },
  });
  await prisma.organizationSettings.create({
    data: {
      organizationId: cenario.organization.id,
      logoUrl: "https://cdn.example.test/logo-padrao.png",
      logoHeight: 40,
    },
  });

  // "localhost" é reservado em qualquer ambiente (hostnameReservado),
  // nunca dependente de NEXT_PUBLIC_SITE_URL — diferente de
  // "demo.syntaks.com.br", que só é reservado em produção de verdade.
  hostAtual.valor = "localhost";
  const resultado = await resolverIdentidadeVisual();
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: cenario.organization.id },
  });

  expect(resultado).toEqual({
    nome: org.name,
    logo: "https://cdn.example.test/logo-padrao.png",
    logoAltura: 40,
  });
});

test("host desconhecido: genérico, nenhuma organização resolvida", async () => {
  hostAtual.valor = "www.nunca-cadastrado-em-lugar-nenhum-teste.test";
  const resultado = await resolverIdentidadeVisual();

  expect(resultado).toEqual({ nome: siteConfig.nome, logo: null, logoAltura: null });
});
