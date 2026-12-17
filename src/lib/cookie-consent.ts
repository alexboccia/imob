// =======================================================================
// Consentimento de cookies do site institucional (Syntaks)
// =======================================================================
// Site institucional não tem conta de visitante — a única identidade é o
// navegador, mesmo racional de favoritos.ts. A diferença é o sentido do
// fail: favoritos é fail-OPEN (perder o dado só custa conveniência);
// consentimento é FAIL-CLOSED por decisão explícita do produto — qualquer
// ausência, erro ou dúvida é tratada como "sem consentimento", nunca como
// "autorizado". Isso vale para:
//   - storage bloqueado/indisponível;
//   - registro corrompido ou em formato inesperado;
//   - versão da política OU do mecanismo diferente da atual (mudança
//     relevante exige nova manifestação, não reaproveita a antiga);
//   - prazo de validade (12 meses, aprovado explicitamente) expirado.
// Em qualquer um desses casos, o banner volta a aparecer e nenhuma
// tecnologia opcional (hoje: só analítica, quando vier a existir) é
// considerada autorizada.
// =======================================================================

export const VERSAO_POLITICA_COOKIES = "1.0";
export const VERSAO_MECANISMO_CONSENTIMENTO = "1.0";
// 12 meses, aprovados explicitamente (não é decisão desta implementação).
export const VALIDADE_CONSENTIMENTO_DIAS = 365;

const CHAVE_CONSENTIMENTO = "syntaks:cookie-consentimento:v1";

export type CategoriasConsentimento = {
  // Sempre true — nunca persistido como false, nunca controlável pelo
  // visitante (cookies funcionais foram removidos desta etapa por
  // decisão aprovada: nenhuma tecnologia correspondente existe hoje).
  necessarios: true;
  analiticos: boolean;
};

export type RegistroConsentimento = {
  categorias: CategoriasConsentimento;
  decididoEm: string; // ISO 8601
  versaoPolitica: string;
  versaoMecanismo: string;
};

export type ArmazenamentoSimples = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function armazenamentoDoNavegador(): ArmazenamentoSimples | null {
  try {
    if (typeof window === "undefined") return null;
    const storage = window.localStorage;
    // Alguns navegadores expõem o objeto mas lançam no primeiro uso.
    storage.getItem(CHAVE_CONSENTIMENTO);
    return storage;
  } catch {
    return null;
  }
}

function expirado(decididoEm: string): boolean {
  const data = new Date(decididoEm);
  if (Number.isNaN(data.getTime())) return true;
  const limite = new Date(data);
  limite.setDate(limite.getDate() + VALIDADE_CONSENTIMENTO_DIAS);
  return limite.getTime() <= Date.now();
}

function registroValido(valor: unknown): valor is RegistroConsentimento {
  if (!valor || typeof valor !== "object") return false;
  const r = valor as Partial<RegistroConsentimento>;
  if (
    typeof r.decididoEm !== "string" ||
    typeof r.versaoPolitica !== "string" ||
    typeof r.versaoMecanismo !== "string"
  ) {
    return false;
  }
  if (!r.categorias || typeof r.categorias !== "object") return false;
  if (r.categorias.necessarios !== true) return false;
  if (typeof r.categorias.analiticos !== "boolean") return false;
  return true;
}

/**
 * Lê o consentimento válido — null em QUALQUER caso que não seja "existe
 * uma manifestação que vale agora" (ver cabeçalho do arquivo: fail-closed
 * em cada ramo). null nunca deve ser interpretado como autorização.
 */
export function lerConsentimento(
  armazenamento: ArmazenamentoSimples | null
): RegistroConsentimento | null {
  if (!armazenamento) return null;
  try {
    const bruto = armazenamento.getItem(CHAVE_CONSENTIMENTO);
    if (!bruto) return null;
    const valor: unknown = JSON.parse(bruto);
    if (!registroValido(valor)) return null;
    if (valor.versaoPolitica !== VERSAO_POLITICA_COOKIES) return null;
    if (valor.versaoMecanismo !== VERSAO_MECANISMO_CONSENTIMENTO) return null;
    if (expirado(valor.decididoEm)) return null;
    return valor;
  } catch {
    return null;
  }
}

/**
 * Grava a escolha do visitante; false quando o navegador não deixou
 * (bloqueio, cota) — falha de persistência NUNCA autoriza nada: quem
 * chama trata `false` mantendo o estado "sem consentimento" (o registro
 * simplesmente não existe para a próxima leitura).
 */
export function gravarConsentimento(
  armazenamento: ArmazenamentoSimples | null,
  analiticos: boolean
): boolean {
  if (!armazenamento) return false;
  const registro: RegistroConsentimento = {
    categorias: { necessarios: true, analiticos },
    decididoEm: new Date().toISOString(),
    versaoPolitica: VERSAO_POLITICA_COOKIES,
    versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
  };
  try {
    armazenamento.setItem(CHAVE_CONSENTIMENTO, JSON.stringify(registro));
    return true;
  } catch {
    return false;
  }
}

/**
 * Revoga a manifestação (remove o registro) — a próxima leitura volta a
 * ser "sem consentimento" e o banner reaparece, exatamente como se o
 * visitante nunca tivesse decidido.
 */
export function revogarConsentimento(armazenamento: ArmazenamentoSimples | null): boolean {
  if (!armazenamento) return false;
  try {
    armazenamento.removeItem(CHAVE_CONSENTIMENTO);
    return true;
  } catch {
    return false;
  }
}
