import { test, expect, afterEach, vi } from "vitest";

const hostAtual = vi.hoisted(() => ({ valor: null as string | null }));
vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers(hostAtual.valor ? { host: hostAtual.valor } : {})),
}));

import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import { siteConfig } from "@/lib/site-config";
import { resolverIdentidadeVisual } from "@/app/app/login/page";

// =======================================================================
// Logo na tela de /app/login — só existe "a organização desta página"
// quando o Host é um domínio CUSTOM confirmado (ver comentário em
// page.tsx). Host reservado/desconhecido cai no genérico de sempre.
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

test("host reservado (domínio canônico da plataforma): genérico, nunca o logo de uma organização específica", async () => {
  hostAtual.valor = "demo.syntaks.com.br";
  const resultado = await resolverIdentidadeVisual();

  expect(resultado).toEqual({ nome: siteConfig.nome, logo: null, logoAltura: null });
});

test("host desconhecido: genérico", async () => {
  hostAtual.valor = "www.nunca-cadastrado-em-lugar-nenhum-teste.test";
  const resultado = await resolverIdentidadeVisual();

  expect(resultado).toEqual({ nome: siteConfig.nome, logo: null, logoAltura: null });
});
