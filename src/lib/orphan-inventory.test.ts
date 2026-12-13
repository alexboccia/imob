import { describe, test, expect } from "vitest";
import { classificarOrfaos } from "@/lib/orphan-inventory";

const AGORA = new Date("2026-01-01T12:00:00.000Z");
const HORA_MS = 60 * 60 * 1000;

describe("classificarOrfaos", () => {
  test("objeto de organização que não existe mais é alta confiança", () => {
    const relatorio = classificarOrfaos(
      [{ key: "org-excluida/imoveis/1.webp", size: 100, lastModified: AGORA }],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.altaConfianca).toEqual([
      { key: "org-excluida/imoveis/1.webp", size: 100, organizationId: "org-excluida" },
    ]);
    expect(relatorio.mediaConfianca).toEqual([]);
  });

  test("objeto de organização existente, sem referência e com mais de 24h é confiança média", () => {
    const antigo = new Date(AGORA.getTime() - 25 * HORA_MS);
    const relatorio = classificarOrfaos(
      [{ key: "org-existente/imoveis/1.webp", size: 100, lastModified: antigo }],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.mediaConfianca).toEqual([
      { key: "org-existente/imoveis/1.webp", size: 100, organizationId: "org-existente" },
    ]);
    expect(relatorio.altaConfianca).toEqual([]);
  });

  test("objeto recente (upload em voo) nunca é classificado, mesmo sem referência", () => {
    const recente = new Date(AGORA.getTime() - 1 * HORA_MS);
    const relatorio = classificarOrfaos(
      [{ key: "org-existente/imoveis/1.webp", size: 100, lastModified: recente }],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.altaConfianca).toEqual([]);
    expect(relatorio.mediaConfianca).toEqual([]);
  });

  test("objeto referenciado por uma Media nunca é classificado como órfão", () => {
    const antigo = new Date(AGORA.getTime() - 25 * HORA_MS);
    const relatorio = classificarOrfaos(
      [{ key: "org-existente/imoveis/1.webp", size: 100, lastModified: antigo }],
      new Set(["org-existente"]),
      new Set(["org-existente/imoveis/1.webp"]),
      AGORA
    );
    expect(relatorio.altaConfianca).toEqual([]);
    expect(relatorio.mediaConfianca).toEqual([]);
  });

  test("chave fora do padrão esperado (sem barra) não é classificada automaticamente", () => {
    const relatorio = classificarOrfaos(
      [{ key: "arquivo-sem-prefixo.webp", size: 100, lastModified: AGORA }],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.altaConfianca).toEqual([]);
    expect(relatorio.mediaConfianca).toEqual([]);
  });

  test("objeto sem lastModified nunca é removido por engano (idade tratada como infinita, mas isso só importa se vier a ser usado pra elegibilidade — aqui só confirma que não derruba a classificação)", () => {
    const relatorio = classificarOrfaos(
      [{ key: "org-existente/imoveis/1.webp", size: 100 }],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    // Idade "Infinity" > 24h, então ainda entra como confiança média —
    // mas nunca lançou exceção nem foi ignorado por falta do campo.
    expect(relatorio.mediaConfianca).toHaveLength(1);
  });

  test("totalObjetosVarridos reflete a entrada, independente da classificação", () => {
    const relatorio = classificarOrfaos(
      [
        { key: "org-existente/imoveis/1.webp", size: 100, lastModified: AGORA },
        { key: "org-excluida/imoveis/2.webp", size: 200, lastModified: AGORA },
      ],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.totalObjetosVarridos).toBe(2);
  });

  // Fase 120-finalização — soma de bytes por confiança, pra relatório de
  // armazenamento sem precisar somar a lista manualmente.
  test("soma o tamanho em bytes por categoria de confiança", () => {
    const antigo = new Date(AGORA.getTime() - 25 * HORA_MS);
    const relatorio = classificarOrfaos(
      [
        { key: "org-excluida/imoveis/1.webp", size: 1000, lastModified: antigo },
        { key: "org-excluida/imoveis/2.webp", size: 2000, lastModified: antigo },
        { key: "org-existente/imoveis/3.webp", size: 500, lastModified: antigo },
      ],
      new Set(["org-existente"]),
      new Set(),
      AGORA
    );
    expect(relatorio.tamanhoAltaConfiancaBytes).toBe(3000);
    expect(relatorio.tamanhoMediaConfiancaBytes).toBe(500);
  });
});
