#!/usr/bin/env bash
# =======================================================================
# Backup lógico (pg_dump) — Fase 120 (backup/restore Neon)
# =======================================================================
# Script LOCAL, não executado automaticamente em lugar nenhum (sem cron,
# sem gatilho de deploy). Nunca commitar o arquivo de saída — grava em
# backups/, ignorado pelo git (ver .gitignore).
#
# Uso pretendido: apontar DATABASE_URL para QUALQUER banco Postgres
# (local, de teste, ou — quando autorizado no futuro, com credencial
# ROTACIONADA e fornecida por mecanismo seguro, nunca colada em chat —
# a connection string SEM POOLING de produção na Neon, conforme a
# própria documentação da Neon recomenda para pg_dump: "avoid using
# pg_dump over a pooled connection string"). Esta sessão nunca executou
# isto contra produção — só documentado e testado contra o Postgres
# local de desenvolvimento (ver
# docs/tecnico/banco/fase-120-backup-neon/05-TESTE-DE-RESTAURACAO.md).
#
# Confirmação explícita obrigatória — mesma doutrina já usada em
# prisma/seed-demo.ts: dúvida = não roda.
set -euo pipefail

if [ "${BACKUP_CONFIRM:-}" != "yes" ]; then
  echo "Recusado: defina BACKUP_CONFIRM=yes explicitamente para confirmar que você quer gerar um backup." >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Recusado: defina DATABASE_URL (string de conexão SEM pooling — a Neon recomenda não usar pg_dump sobre conexão com pool)." >&2
  exit 1
fi

# Redige a connection string pra qualquer coisa que vá pro log/console —
# host e nome do banco são úteis pra auditoria, usuário/senha NUNCA.
# Formato esperado: postgresql://user:pass@host/db?params
ORIGEM_REDIGIDA=$(echo "$DATABASE_URL" | sed -E 's#^(postgres(ql)?://)[^@]*@#\1***:***@#')

OUT_DIR="backups"
mkdir -p "$OUT_DIR"
TIMESTAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT_FILE="${OUT_DIR}/backup-${TIMESTAMP}.dump"
LOG_FILE="${OUT_DIR}/backup-log.jsonl"

# Nunca sobrescrever um backup existente silenciosamente — mesmo sendo
# improvável (timestamp por segundo), dois disparos na mesma janela não
# devem fazer um backup desaparecer sem aviso.
if [ -e "$OUT_FILE" ] || [ -e "${OUT_FILE}.enc" ]; then
  echo "Recusado: ${OUT_FILE} (ou sua versão .enc) já existe — aguarde um segundo e rode de novo, nunca sobrescrevendo um backup existente." >&2
  exit 1
fi

# Identificação do ambiente e rastreabilidade da execução (seção 6 do
# briefing 127-A2) — nunca inferido da connection string (que pode estar
# redigida/ambígua): rótulo explícito, opcional, default neutro.
AMBIENTE="${BACKUP_ENV_LABEL:-nao-informado}"
EXECUTADO_POR="$(whoami)@$(hostname)"

echo "Origem (redigida): ${ORIGEM_REDIGIDA}"
echo "Ambiente declarado: ${AMBIENTE}"
echo "Gerando backup em formato custom (pg_dump -F c)..."

if ! pg_dump "$DATABASE_URL" -F c -f "$OUT_FILE"; then
  # Nunca deixar um dump parcial/corrompido no disco se o pg_dump falhou
  # no meio — um arquivo incompleto poderia ser confundido com um backup
  # válido por quem olhar o diretório depois.
  rm -f "$OUT_FILE"
  echo "{\"timestamp\":\"${TIMESTAMP}\",\"origem\":\"${ORIGEM_REDIGIDA}\",\"ambiente\":\"${AMBIENTE}\",\"executadoPor\":\"${EXECUTADO_POR}\",\"resultado\":\"FALHA\"}" >> "$LOG_FILE"
  echo "Falha ao gerar o backup — nada foi salvo com sucesso (arquivo parcial removido)." >&2
  exit 1
fi

TAMANHO=$(wc -c < "$OUT_FILE" | tr -d ' ')

# Verificação de integridade: pg_restore --list não restaura nada, só lê
# o cabeçalho/índice do dump — confirma que o arquivo não está
# corrompido e é um dump válido, sem precisar de um banco de destino.
if ! pg_restore --list "$OUT_FILE" > /dev/null 2>&1; then
  echo "{\"timestamp\":\"${TIMESTAMP}\",\"origem\":\"${ORIGEM_REDIGIDA}\",\"ambiente\":\"${AMBIENTE}\",\"executadoPor\":\"${EXECUTADO_POR}\",\"arquivo\":\"${OUT_FILE}\",\"tamanhoBytes\":${TAMANHO},\"resultado\":\"ARQUIVO_INVALIDO\"}" >> "$LOG_FILE"
  echo "ALERTA: o arquivo foi gerado mas pg_restore --list não conseguiu ler seu índice — tratar como backup NÃO confiável." >&2
  exit 1
fi

# Hash de integridade — sha256sum (Linux/coreutils) ou shasum -a 256 (macOS).
if command -v sha256sum > /dev/null 2>&1; then
  HASH=$(sha256sum "$OUT_FILE" | cut -d' ' -f1)
elif command -v shasum > /dev/null 2>&1; then
  HASH=$(shasum -a 256 "$OUT_FILE" | cut -d' ' -f1)
else
  HASH="indisponivel-sem-sha256sum-ou-shasum"
fi

PG_DUMP_VERSAO=$(pg_dump --version | head -1)

# Fase 127 (item 6 — criptografia, quando necessária) — o dump contém
# dados pessoais reais quando a origem é produção (nome/e-mail/telefone
# de clientes, corretores, etc.). Criptografia é OPCIONAL (backups
# locais/de teste não precisam), mas fortemente recomendada para
# qualquer backup real — nunca habilitada por padrão sem confirmação,
# mesma doutrina do resto do script.
ARQUIVO_FINAL="$OUT_FILE"
CRIPTOGRAFADO="false"
if [ -n "${BACKUP_ENCRYPT_PASSPHRASE:-}" ]; then
  ARQUIVO_CIFRADO="${OUT_FILE}.enc"
  if ! openssl enc -aes-256-cbc -pbkdf2 -salt -in "$OUT_FILE" -out "$ARQUIVO_CIFRADO" -pass env:BACKUP_ENCRYPT_PASSPHRASE; then
    echo "{\"timestamp\":\"${TIMESTAMP}\",\"origem\":\"${ORIGEM_REDIGIDA}\",\"ambiente\":\"${AMBIENTE}\",\"executadoPor\":\"${EXECUTADO_POR}\",\"arquivo\":\"${OUT_FILE}\",\"tamanhoBytes\":${TAMANHO},\"resultado\":\"FALHA_CRIPTOGRAFIA\"}" >> "$LOG_FILE"
    echo "ALERTA: pg_dump e a verificação de integridade tiveram sucesso, mas a criptografia falhou — o arquivo original (sem criptografia) permanece em ${OUT_FILE}." >&2
    exit 1
  fi
  # O dump sem criptografia nunca fica no disco depois que a versão
  # cifrada existe e foi confirmada — sem isso, criptografar não
  # protegeria nada.
  rm -f "$OUT_FILE"
  ARQUIVO_FINAL="$ARQUIVO_CIFRADO"
  CRIPTOGRAFADO="true"
  echo "Backup criptografado (AES-256-CBC, PBKDF2) — o arquivo sem criptografia foi removido."
else
  echo "AVISO: backup NÃO criptografado. Para um backup real de produção (contém dados pessoais), defina BACKUP_ENCRYPT_PASSPHRASE." >&2
fi

echo "Backup concluído: ${ARQUIVO_FINAL} (${TAMANHO} bytes antes da criptografia, se aplicável)"
echo "SHA-256 (do dump, antes da criptografia): ${HASH}"
echo "Ferramenta: ${PG_DUMP_VERSAO}"
echo "Nunca commitar este arquivo — confirme que 'backups/' está no .gitignore."

echo "{\"timestamp\":\"${TIMESTAMP}\",\"origem\":\"${ORIGEM_REDIGIDA}\",\"ambiente\":\"${AMBIENTE}\",\"executadoPor\":\"${EXECUTADO_POR}\",\"arquivo\":\"${ARQUIVO_FINAL}\",\"tamanhoBytes\":${TAMANHO},\"sha256DoDump\":\"${HASH}\",\"criptografado\":${CRIPTOGRAFADO},\"ferramenta\":\"${PG_DUMP_VERSAO}\",\"resultado\":\"SUCESSO\"}" >> "$LOG_FILE"
echo "Registro de execução: ${LOG_FILE}"
