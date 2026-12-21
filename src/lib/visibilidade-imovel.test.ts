import { describe, test, expect } from "vitest";
import {
  visibilidadePublica,
  filtroFichaPublica,
  fichaEhPublica,
  STATUS_SEM_FICHA_PUBLICA,
} from "@/lib/visibilidade-imovel";

// Fase 147 — regressão do bug real: arquivar um imóvel nunca mudou seu
// `status`, e nenhuma destas funções olhava `archivedAt`. Testes puros
// (sem banco) para as regras booleanas e o shape dos filtros.

describe("visibilidadePublica", () => {
  test("exige status AVAILABLE e não arquivado", () => {
    expect(visibilidadePublica("org-1")).toEqual({
      organizationId: "org-1",
      status: "AVAILABLE",
      archivedAt: null,
    });
  });
});

describe("filtroFichaPublica", () => {
  test("exclui DRAFT/INACTIVE e arquivados, mas aceita o resto", () => {
    expect(filtroFichaPublica("org-1")).toEqual({
      organizationId: "org-1",
      status: { notIn: ["DRAFT", "INACTIVE"] },
      archivedAt: null,
    });
  });
});

describe("fichaEhPublica", () => {
  test("AVAILABLE sem arquivamento: ficha pública", () => {
    expect(fichaEhPublica("AVAILABLE", null)).toBe(true);
  });

  test("RESERVED/SOLD/RENTED sem arquivamento continuam com ficha pública", () => {
    expect(fichaEhPublica("RESERVED", null)).toBe(true);
    expect(fichaEhPublica("SOLD", null)).toBe(true);
    expect(fichaEhPublica("RENTED", null)).toBe(true);
  });

  test.each(STATUS_SEM_FICHA_PUBLICA)("%s nunca tem ficha pública", (status) => {
    expect(fichaEhPublica(status, null)).toBe(false);
  });

  test("bug real da Fase 147: AVAILABLE arquivado não tem mais ficha pública", () => {
    expect(fichaEhPublica("AVAILABLE", new Date())).toBe(false);
  });

  test("arquivado bloqueia mesmo com status que normalmente teria ficha pública", () => {
    expect(fichaEhPublica("RESERVED", new Date())).toBe(false);
    expect(fichaEhPublica("SOLD", new Date())).toBe(false);
  });
});
