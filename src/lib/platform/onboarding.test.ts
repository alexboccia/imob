import { describe, test, expect } from "vitest";
import { calcularOnboarding, type DadosOnboarding } from "@/lib/platform/onboarding";

const BASE: DadosOnboarding = {
  organizacaoExiste: true,
  planoSelecionado: true,
  ownerExiste: true,
  ownerAtivo: true,
  brandingConfigurado: false,
  dominioCustomCadastrado: false,
  dominioCustomVerificado: false,
  dominioCustomAtivo: false,
  dominioNaoAplicavel: false,
  emailDomainCadastrado: false,
  emailDomainVerificado: false,
  assinaturaConfigurada: true,
  primeirosImoveisCadastrados: true,
  treinamentoConcluidoEm: null,
  implantacaoConcluidaEm: null,
};

function item(resultado: ReturnType<typeof calcularOnboarding>, chave: string) {
  const encontrado = resultado.itens.find((i) => i.chave === chave);
  if (!encontrado) throw new Error(`item ${chave} não encontrado`);
  return encontrado;
}

describe("calcularOnboarding — publicationStatus", () => {
  test("organização básica (sem domínio/e-mail próprios) fica PRONTO — features opcionais nunca bloqueiam", () => {
    const resultado = calcularOnboarding(BASE);
    expect(resultado.publicationStatus).toBe("PRONTO");
    expect(item(resultado, "pronta_para_publicacao").status).toBe("CONCLUIDO");
  });

  test("owner ainda não ativado (INVITED) bloqueia com PENDENTE_OWNER, mesmo com tudo mais ok", () => {
    const resultado = calcularOnboarding({ ...BASE, ownerAtivo: false });
    expect(resultado.publicationStatus).toBe("PENDENTE_OWNER");
  });

  test("domínio custom cadastrado mas não ACTIVE bloqueia com PENDENTE_DOMINIO", () => {
    const resultado = calcularOnboarding({
      ...BASE,
      dominioCustomCadastrado: true,
      dominioCustomVerificado: true,
      dominioCustomAtivo: false,
    });
    expect(resultado.publicationStatus).toBe("PENDENTE_DOMINIO");
  });

  test("domínio custom ACTIVE não bloqueia", () => {
    const resultado = calcularOnboarding({
      ...BASE,
      dominioCustomCadastrado: true,
      dominioCustomVerificado: true,
      dominioCustomAtivo: true,
    });
    expect(resultado.publicationStatus).toBe("PRONTO");
  });

  test("e-mail cadastrado mas não verificado bloqueia com PENDENTE_EMAIL", () => {
    const resultado = calcularOnboarding({ ...BASE, emailDomainCadastrado: true, emailDomainVerificado: false });
    expect(resultado.publicationStatus).toBe("PENDENTE_EMAIL");
  });

  test("e-mail verificado não bloqueia", () => {
    const resultado = calcularOnboarding({ ...BASE, emailDomainCadastrado: true, emailDomainVerificado: true });
    expect(resultado.publicationStatus).toBe("PRONTO");
  });

  test("owner pendente tem prioridade sobre domínio/e-mail pendentes (primeira checagem vence)", () => {
    const resultado = calcularOnboarding({
      ...BASE,
      ownerAtivo: false,
      dominioCustomCadastrado: true,
      dominioCustomAtivo: false,
      emailDomainCadastrado: true,
      emailDomainVerificado: false,
    });
    expect(resultado.publicationStatus).toBe("PENDENTE_OWNER");
  });
});

describe("calcularOnboarding — itens individuais", () => {
  test("subdomínio syntaks é sempre CONCLUIDO no modelo de acesso atual", () => {
    const resultado = calcularOnboarding(BASE);
    expect(item(resultado, "subdominio_syntaks").status).toBe("CONCLUIDO");
  });

  test("dns_configurado e dominio_verificado ficam PENDENTE sem nenhum domínio custom cadastrado", () => {
    const resultado = calcularOnboarding(BASE);
    expect(item(resultado, "dns_configurado").status).toBe("PENDENTE");
    expect(item(resultado, "dominio_verificado").status).toBe("PENDENTE");
  });

  test("domínio cadastrado mas ainda não verificado fica EM_ANDAMENTO (não PENDENTE)", () => {
    const resultado = calcularOnboarding({ ...BASE, dominioCustomCadastrado: true });
    expect(item(resultado, "dominio_cadastrado").status).toBe("CONCLUIDO");
    expect(item(resultado, "dns_configurado").status).toBe("EM_ANDAMENTO");
    expect(item(resultado, "dominio_verificado").status).toBe("EM_ANDAMENTO");
    expect(item(resultado, "https_ativo").status).toBe("EM_ANDAMENTO");
  });

  test("domínio verificado mas ainda não ACTIVE: dominio_verificado CONCLUIDO, https_ativo EM_ANDAMENTO", () => {
    const resultado = calcularOnboarding({
      ...BASE,
      dominioCustomCadastrado: true,
      dominioCustomVerificado: true,
      dominioCustomAtivo: false,
    });
    expect(item(resultado, "dominio_verificado").status).toBe("CONCLUIDO");
    expect(item(resultado, "https_ativo").status).toBe("EM_ANDAMENTO");
  });

  test("branding_configurado reflete só a presença de uma linha OrganizationBranding", () => {
    expect(item(calcularOnboarding(BASE), "branding_configurado").status).toBe("PENDENTE");
    expect(item(calcularOnboarding({ ...BASE, brandingConfigurado: true }), "branding_configurado").status).toBe(
      "CONCLUIDO"
    );
  });
});

// Fase 151.4 — etapas novas (assinatura, primeiros imóveis, manuais) e
// o percentual/status geral de implantação.
describe("calcularOnboarding — Fase 151.4", () => {
  test("etapas automáticas novas refletem os dados recebidos", () => {
    const resultado = calcularOnboarding(BASE);
    expect(item(resultado, "assinatura_configurada").status).toBe("CONCLUIDO");
    expect(item(resultado, "primeiros_imoveis").status).toBe("CONCLUIDO");

    const semNada = calcularOnboarding({ ...BASE, assinaturaConfigurada: false, primeirosImoveisCadastrados: false });
    expect(item(semNada, "assinatura_configurada").status).toBe("PENDENTE");
    expect(item(semNada, "primeiros_imoveis").status).toBe("PENDENTE");
  });

  test("etapas manuais (treinamento, implantação) só concluem com data registrada", () => {
    const resultado = calcularOnboarding(BASE);
    expect(item(resultado, "treinamento_cliente").status).toBe("PENDENTE");
    expect(item(resultado, "implantacao_concluida").status).toBe("PENDENTE");
    expect(item(resultado, "treinamento_cliente").manual).toBe(true);

    const comTreinamento = calcularOnboarding({ ...BASE, treinamentoConcluidoEm: new Date("2026-01-01") });
    expect(item(comTreinamento, "treinamento_cliente").status).toBe("CONCLUIDO");
  });

  test("domínio marcado como não aplicável sai do denominador do percentual (nunca conta como pendência)", () => {
    // Organização sem nenhum domínio custom e cada item de domínio
    // aplicável normalmente — faltam 3 dos itens aplicáveis.
    const semMarcar = calcularOnboarding(BASE);
    expect(item(semMarcar, "dominio_cadastrado").aplicavel).toBe(true);

    const marcado = calcularOnboarding({ ...BASE, dominioNaoAplicavel: true });
    expect(item(marcado, "dominio_cadastrado").aplicavel).toBe(false);
    expect(item(marcado, "dns_configurado").aplicavel).toBe(false);
    expect(item(marcado, "dominio_verificado").aplicavel).toBe(false);
    expect(item(marcado, "https_ativo").aplicavel).toBe(false);
    // Percentual sobe porque 3 itens que estariam PENDENTE saem do
    // denominador, não porque viraram CONCLUIDO.
    expect(marcado.percentualConclusao).toBeGreaterThan(semMarcar.percentualConclusao);
  });

  test("domínio CADASTRADO continua aplicável mesmo que dominioNaoAplicavel tenha sido marcado antes", () => {
    // Organização mudou de ideia e contratou domínio depois de marcar
    // "não aplicável" — cadastrado sempre vence a marcação antiga.
    const resultado = calcularOnboarding({
      ...BASE,
      dominioNaoAplicavel: true,
      dominioCustomCadastrado: true,
    });
    expect(item(resultado, "dominio_cadastrado").aplicavel).toBe(true);
  });

  test("percentualConclusao é 100 quando todas as etapas aplicáveis estão concluídas", () => {
    const resultado = calcularOnboarding({
      ...BASE,
      brandingConfigurado: true,
      dominioNaoAplicavel: true,
      emailDomainCadastrado: true,
      emailDomainVerificado: true,
      treinamentoConcluidoEm: new Date(),
      implantacaoConcluidaEm: new Date(),
    });
    expect(resultado.percentualConclusao).toBe(100);
  });

  test("statusImplantacao: CONCLUIDA assim que implantacao_concluida tem data, mesmo com outras pendências", () => {
    const resultado = calcularOnboarding({ ...BASE, ownerAtivo: false, implantacaoConcluidaEm: new Date() });
    expect(resultado.statusImplantacao).toBe("CONCLUIDA");
  });

  test("statusImplantacao: COM_PENDENCIAS quando publicationStatus não está PRONTO", () => {
    const resultado = calcularOnboarding({ ...BASE, ownerAtivo: false });
    expect(resultado.statusImplantacao).toBe("COM_PENDENCIAS");
  });

  test("statusImplantacao: NAO_INICIADA logo após criar a organização, antes de qualquer outra etapa", () => {
    // organizacaoExiste/planoSelecionado permanecem true (toda
    // Organization já nasce com planId) — o resto ainda não aconteceu.
    const resultado = calcularOnboarding({
      ...BASE,
      ownerExiste: false,
      ownerAtivo: false,
      assinaturaConfigurada: false,
      primeirosImoveisCadastrados: false,
    });
    expect(resultado.statusImplantacao).toBe("NAO_INICIADA");
  });

  test("statusImplantacao: EM_ANDAMENTO com progresso real, sem pendência ativa e sem estar concluída", () => {
    const resultado = calcularOnboarding(BASE);
    expect(resultado.statusImplantacao).toBe("EM_ANDAMENTO");
  });
});
