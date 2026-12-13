// Fase 127-A1 — decisão pura (sem I/O) sobre o que o Job de pre-deploy
// `imob2` deve fazer numa execução, extraída de scripts/migrate-deploy.ts
// para ser testável sem banco.
//
// POR QUE ISTO EXISTE: o Job `imob2` roda em QUALQUER deploy da
// DigitalOcean App Platform — inclusive um deploy disparado só por uma
// troca de variável de ambiente (ex: rotação de DATABASE_URL), sem
// nenhum código novo. Antes desta mudança, `migrate-deploy.ts` aplicava
// migrations pendentes incondicionalmente sempre que rodava — o que
// significa que rotacionar a credencial Neon, por si só, aplicaria as
// migrations pendentes em produção antes de existir um backup real
// verificado (ver docs/tecnico/fase-127-desbloqueio-lancamento/19-ESTABILIZACAO-PRE-ROTACAO.md).
//
// A correção: exigir uma decisão EXPLÍCITA a cada execução do Job, via
// `MIGRATE_DEPLOY_MODE`, em vez de um padrão implícito em qualquer
// direção (aplicar sempre seria perigoso agora; pular sempre
// reintroduziria os incidentes de schema desatualizado documentados em
// docs/operations/deployment-runbook.md, seção 3.1).
export type AcaoMigrateDeploy =
  | { tipo: "aplicar" }
  | { tipo: "pular"; motivo: string }
  | { tipo: "erro"; motivo: string };

export const MODO_APLICAR = "apply";
export const MODO_PULAR_INTENCIONAL = "skip-intentional";

export function decidirAcaoMigrateDeploy(modo: string | undefined): AcaoMigrateDeploy {
  if (modo === MODO_APLICAR) {
    return { tipo: "aplicar" };
  }
  if (modo === MODO_PULAR_INTENCIONAL) {
    return {
      tipo: "pular",
      motivo:
        `MIGRATE_DEPLOY_MODE="${MODO_PULAR_INTENCIONAL}" — pulando migrations intencionalmente ` +
        "nesta execução (ex.: deploy cujo único propósito é trocar credencial, sem código novo). " +
        "Nenhuma migration foi aplicada ou verificada.",
    };
  }
  return {
    tipo: "erro",
    motivo:
      `MIGRATE_DEPLOY_MODE ausente ou inválido (recebido: ${JSON.stringify(modo ?? null)}). ` +
      `Defina exatamente "${MODO_APLICAR}" (deploy normal, aplica migrations pendentes) ou ` +
      `"${MODO_PULAR_INTENCIONAL}" (deploy cujo propósito não envolve migrations, ex.: rotação ` +
      "de credencial) — nunca um padrão implícito, para nunca aplicar nem pular migrations por engano.",
  };
}
