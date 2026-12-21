import { describe, test, expect, afterEach, vi } from "vitest";

const enviosReais = vi.hoisted(() => [] as { to: string }[]);
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: vi.fn(async (args: { to: string }) => {
        enviosReais.push({ to: args.to });
        return { data: { id: "fake-id" }, error: null };
      }),
    };
  },
}));

import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";
import {
  processarOrganizacoesComAutomacaoAtiva,
  enviarLembretesPendentes,
  expirarSolicitacoesVencidas,
} from "@/lib/validacao-imovel/servico";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

const DIA_MS = 24 * 60 * 60 * 1000;

async function ligarAutomacao(opcoes: {
  organizationId: string;
  periodicidadeDias?: number;
  enabledAt: Date;
  lembreteAtivo?: boolean;
  lembretePrazoDias?: number;
}) {
  await prisma.organizationSettings.upsert({
    where: { organizationId: opcoes.organizationId },
    create: {
      organizationId: opcoes.organizationId,
      propertyValidationEnabled: true,
      propertyValidationIntervalDays: opcoes.periodicidadeDias ?? 30,
      propertyValidationEnabledAt: opcoes.enabledAt,
      propertyValidationReminderEnabled: opcoes.lembreteAtivo ?? false,
      propertyValidationReminderDays: opcoes.lembretePrazoDias ?? 7,
    },
    update: {
      propertyValidationEnabled: true,
      propertyValidationIntervalDays: opcoes.periodicidadeDias ?? 30,
      propertyValidationEnabledAt: opcoes.enabledAt,
      propertyValidationReminderEnabled: opcoes.lembreteAtivo ?? false,
      propertyValidationReminderDays: opcoes.lembretePrazoDias ?? 7,
    },
  });
}

describe("Fase 145 — automação periódica (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    enviosReais.length = 0;
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function cenarioComImovelEDono(createdAt: Date) {
    vi.stubEnv("RESEND_API_KEY", "chave-fake-de-teste");
    vi.stubEnv("RESEND_FROM_EMAIL", "contato@teste.example");
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: dono.id, createdAt },
    });
    return { cenario, dono, imovel };
  }

  test("organização com automação DESLIGADA nunca é processada", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);

    const resultados = await processarOrganizacoesComAutomacaoAtiva(new Date());
    expect(resultados.some((r) => r.organizationId === cenario.organization.id)).toBe(false);
  });

  test("elegibilidade — periodicidade de 30 dias: elegível só a partir do dia 30, nunca antes", async () => {
    const agora = new Date();
    const { cenario, imovel } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    const antesDoPrazo = await processarOrganizacoesComAutomacaoAtiva(
      new Date(agora.getTime() + 29 * DIA_MS)
    );
    expect(antesDoPrazo.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados ?? 0).toBe(
      0
    );

    const depoisDoPrazo = await processarOrganizacoesComAutomacaoAtiva(
      new Date(agora.getTime() + 31 * DIA_MS)
    );
    const resultado = depoisDoPrazo.find((r) => r.organizationId === cenario.organization.id);
    expect(resultado?.lotesCriados).toBe(1);

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, propertyId: imovel.id },
    });
    expect(request).not.toBeNull();
  });

  test("elegibilidade — periodicidade de 180 dias: 179 dias depois ainda NÃO elegível, 181 dias sim", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 180, enabledAt: agora });

    const antes = await processarOrganizacoesComAutomacaoAtiva(new Date(agora.getTime() + 179 * DIA_MS));
    expect(antes.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados ?? 0).toBe(0);

    const depois = await processarOrganizacoesComAutomacaoAtiva(new Date(agora.getTime() + 181 * DIA_MS));
    expect(depois.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados).toBe(1);
  });

  test("imóvel antigo NÃO fica elegível no instante em que a automação é ligada (sem disparo em massa)", async () => {
    const doisAnosAtras = new Date(Date.now() - 2 * 365 * DIA_MS);
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(doisAnosAtras);
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    const logoAposLigar = await processarOrganizacoesComAutomacaoAtiva(agora);
    expect(
      logoAposLigar.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados ?? 0
    ).toBe(0);
  });

  test("idempotência: rodar o processamento duas vezes não cria um segundo lote para o mesmo imóvel", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    const depoisDoPrazo = new Date(agora.getTime() + 31 * DIA_MS);
    const primeira = await processarOrganizacoesComAutomacaoAtiva(depoisDoPrazo);
    expect(primeira.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados).toBe(1);

    const segunda = await processarOrganizacoesComAutomacaoAtiva(depoisDoPrazo);
    expect(segunda.find((r) => r.organizationId === cenario.organization.id)?.lotesCriados ?? 0).toBe(0);

    const total = await prisma.propertyValidationBatch.count({
      where: { organizationId: cenario.organization.id },
    });
    expect(total).toBe(1);
  });

  test("agrupamento por proprietário: dois imóveis elegíveis do MESMO dono viram UM lote", async () => {
    const agora = new Date();
    const cenario = await criarCenario();
    cenarios.push(cenario);
    vi.stubEnv("RESEND_API_KEY", "chave-fake-de-teste");
    vi.stubEnv("RESEND_FROM_EMAIL", "contato@teste.example");
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovel1 = await criarImovel({ organizationId: cenario.organization.id });
    const imovel2 = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: { in: [imovel1.id, imovel2.id] }, organizationId: cenario.organization.id },
      data: { ownerId: dono.id, createdAt: agora },
    });
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    const resultados = await processarOrganizacoesComAutomacaoAtiva(
      new Date(agora.getTime() + 31 * DIA_MS)
    );
    const resultado = resultados.find((r) => r.organizationId === cenario.organization.id);
    expect(resultado?.lotesCriados).toBe(1);
    expect(resultado?.imoveisIncluidos).toBe(2);
  });

  test("organização Demo com automação ligada: NUNCA dispara e-mail real", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await prisma.organization.update({ where: { id: cenario.organization.id }, data: { isDemo: true } });
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    await processarOrganizacoesComAutomacaoAtiva(new Date(agora.getTime() + 31 * DIA_MS));
    expect(enviosReais).toHaveLength(0);
  });

  test("lembrete: rotaciona o token (o link original para de funcionar) e não reenvia duas vezes", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({
      organizationId: cenario.organization.id,
      periodicidadeDias: 30,
      enabledAt: agora,
      lembreteAtivo: true,
      lembretePrazoDias: 7,
    });
    const momentoEnvio = new Date(agora.getTime() + 31 * DIA_MS);
    await processarOrganizacoesComAutomacaoAtiva(momentoEnvio);

    const batchAntes = await prisma.propertyValidationBatch.findFirstOrThrow({
      where: { organizationId: cenario.organization.id },
    });
    const tokenHashOriginal = batchAntes.tokenHash;
    // expiracaoValidacao() usa Date.now() REAL (sempre o agora de
    // verdade), não o "agora" simulado deste teste — sem isto,
    // `expiresAt` ficaria baseado no momento real de execução do teste,
    // não na linha do tempo simulada (agora+31 dias), e o lote pareceria
    // já vencido pro "momentoLembrete" simulado mais adiante.
    await prisma.propertyValidationBatch.update({
      where: { id: batchAntes.id },
      data: { expiresAt: new Date(momentoEnvio.getTime() + 13 * DIA_MS) },
    });

    const momentoLembrete = new Date(momentoEnvio.getTime() + 8 * DIA_MS);
    const primeiroLembrete = await enviarLembretesPendentes(momentoLembrete);
    expect(primeiroLembrete.lembretesEnviados).toBe(1);

    const batchDepois = await prisma.propertyValidationBatch.findFirstOrThrow({
      where: { id: batchAntes.id },
    });
    expect(batchDepois.tokenHash).not.toBe(tokenHashOriginal);
    expect(batchDepois.reminderSentAt).not.toBeNull();

    const segundoLembrete = await enviarLembretesPendentes(momentoLembrete);
    expect(segundoLembrete.lembretesEnviados).toBe(0); // já foi, não reenvia.
  });

  // Fase 145.1 — bug real encontrado usando a própria tela de
  // configurações: "15 dias antes" nunca disparava, porque o link só
  // valia 14 dias no total (impossível avisar 15 dias antes de um
  // prazo de 14). Corrigido calculando o lembrete a partir de
  // `expiresAt` (antes do vencimento), não de `sentAt` (depois do
  // envio), e aumentando a validade do link pra 21 dias — este teste
  // prova que a opção de 15 dias agora dispara de verdade.
  test("lembrete de 15 dias antes do vencimento dispara (bug real: antes nunca disparava)", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({
      organizationId: cenario.organization.id,
      periodicidadeDias: 30,
      enabledAt: agora,
      lembreteAtivo: true,
      lembretePrazoDias: 15,
    });
    const momentoEnvio = new Date(agora.getTime() + 31 * DIA_MS);
    await processarOrganizacoesComAutomacaoAtiva(momentoEnvio);

    const batch = await prisma.propertyValidationBatch.findFirstOrThrow({
      where: { organizationId: cenario.organization.id },
    });
    // Mesmo racional do teste acima: expiresAt precisa estar na linha
    // do tempo SIMULADA, não na real. Lote expira 20 dias depois do
    // envio (dentro dos 21 dias de validade).
    await prisma.propertyValidationBatch.update({
      where: { id: batch.id },
      data: { expiresAt: new Date(momentoEnvio.getTime() + 20 * DIA_MS) },
    });

    // Faltam exatamente 14 dias pro vencimento — dentro da janela de
    // "15 dias antes" (ainda não entraria na janela de "7 dias antes").
    const momentoLembrete = new Date(momentoEnvio.getTime() + 6 * DIA_MS);
    const resultado = await enviarLembretesPendentes(momentoLembrete);
    expect(resultado.lembretesEnviados).toBe(1);

    const batchDepois = await prisma.propertyValidationBatch.findFirstOrThrow({
      where: { id: batch.id },
    });
    expect(batchDepois.reminderSentAt).not.toBeNull();
  });

  test("expiração: solicitação vencida sem resposta vira EXPIRADO", async () => {
    const agora = new Date();
    const { cenario } = await cenarioComImovelEDono(agora);
    await ligarAutomacao({ organizationId: cenario.organization.id, periodicidadeDias: 30, enabledAt: agora });

    const momentoEnvio = new Date(agora.getTime() + 31 * DIA_MS);
    await processarOrganizacoesComAutomacaoAtiva(momentoEnvio);

    const batch = await prisma.propertyValidationBatch.findFirstOrThrow({
      where: { organizationId: cenario.organization.id },
    });
    await prisma.propertyValidationBatch.update({
      where: { id: batch.id },
      data: { expiresAt: new Date(momentoEnvio.getTime() - 1000) },
    });

    const resultado = await expirarSolicitacoesVencidas(momentoEnvio);
    expect(resultado.expiradas).toBeGreaterThanOrEqual(1);

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, batchId: batch.id },
    });
    expect(request.status).toBe("EXPIRADO");
  });
});
