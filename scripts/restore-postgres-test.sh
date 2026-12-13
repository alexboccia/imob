#!/usr/bin/env bash
# =======================================================================
# Teste de restauração (pg_restore) — Fase 120 (backup/restore Neon)
# =======================================================================
# SÓ para ambiente de teste/descartável. Nunca aponta pra produção — a
# guarda abaixo recusa qualquer TARGET_DATABASE_URL que não pareça local,
# mesma doutrina de prisma/seed-demo.ts (dúvida = não roda). Este script
# nunca foi executado contra nenhum banco além do Postgres local de
# desenvolvimento desta sessão (ver
# docs/tecnico/banco/fase-120-backup-neon/05-TESTE-DE-RESTAURACAO.md).
set -euo pipefail

redigir() {
  echo "$1" | sed -E 's#^(postgres(ql)?://)[^@]*@#\1***:***@#'
}

if [ "${RESTORE_CONFIRM:-}" != "yes-i-am-sure" ]; then
  echo 'Recusado: defina RESTORE_CONFIRM="yes-i-am-sure" explicitamente.' >&2
  exit 1
fi

if [ -z "${DUMP_FILE:-}" ] || [ ! -f "${DUMP_FILE}" ]; then
  echo "Recusado: defina DUMP_FILE apontando para um arquivo .dump (ou .dump.enc) existente." >&2
  exit 1
fi

# Fase 127 — descriptografia, espelhando a criptografia opcional de
# scripts/backup-postgres.sh. Detecta pela extensão .enc, nunca pelo
# conteúdo (não tenta "adivinhar" se um arquivo está cifrado).
ARQUIVO_TEMPORARIO=""
if [[ "${DUMP_FILE}" == *.enc ]]; then
  if [ -z "${BACKUP_ENCRYPT_PASSPHRASE:-}" ]; then
    echo "Recusado: ${DUMP_FILE} parece criptografado (.enc), defina BACKUP_ENCRYPT_PASSPHRASE com a mesma senha usada no backup." >&2
    exit 1
  fi
  ARQUIVO_TEMPORARIO="$(mktemp)"
  trap 'rm -f "${ARQUIVO_TEMPORARIO}"' EXIT
  if ! openssl enc -d -aes-256-cbc -pbkdf2 -salt -in "${DUMP_FILE}" -out "${ARQUIVO_TEMPORARIO}" -pass env:BACKUP_ENCRYPT_PASSPHRASE; then
    echo "Recusado: falha ao descriptografar ${DUMP_FILE} — senha incorreta ou arquivo corrompido." >&2
    exit 1
  fi
  DUMP_FILE="${ARQUIVO_TEMPORARIO}"
  echo "Arquivo descriptografado com sucesso para um arquivo temporário (removido ao final da execução)."
fi

if [ -z "${TARGET_DATABASE_URL:-}" ]; then
  echo "Recusado: defina TARGET_DATABASE_URL (o banco de DESTINO, sempre descartável)." >&2
  exit 1
fi

if [[ "${TARGET_DATABASE_URL}" != *"localhost"* && "${TARGET_DATABASE_URL}" != *"127.0.0.1"* ]]; then
  if [ "${RESTORE_ALLOW_REMOTE:-}" != "yes-i-am-sure" ]; then
    echo "Recusado: TARGET_DATABASE_URL não parece um banco local. Se isto é mesmo um banco de teste remoto e descartável (NUNCA produção), defina RESTORE_ALLOW_REMOTE=yes-i-am-sure." >&2
    exit 1
  fi
fi

if [ -n "${DATABASE_URL:-}" ] && [ "${DATABASE_URL}" = "${TARGET_DATABASE_URL}" ]; then
  echo "Recusado: TARGET_DATABASE_URL é igual a DATABASE_URL — nunca restaure sobre a própria origem." >&2
  exit 1
fi

# Fase 127-A2 — destino não vazio: restaurar por cima de um banco que já
# tem tabelas mistura dois conjuntos de dados silenciosamente (pg_restore
# não apaga nada por padrão, só tenta criar/inserir por cima) — pode
# parecer ter funcionado e deixar o destino num estado que não é nem o
# backup nem o que havia antes. Recusado por padrão, mesma doutrina do
# resto do script (dúvida = não roda).
echo "Verificando se o banco de destino está vazio..."
TABELAS_EXISTENTES=$(psql "${TARGET_DATABASE_URL}" -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';" | tr -d ' ')
if [ "${TABELAS_EXISTENTES}" != "0" ]; then
  if [ "${RESTORE_TARGET_NOT_EMPTY_CONFIRM:-}" != "yes-i-am-sure" ]; then
    echo "Recusado: o banco de destino já tem ${TABELAS_EXISTENTES} tabela(s) — restaurar por cima pode misturar dados de forma silenciosa. Se isto é intencional (ex.: destino descartável que você sabe estar seguro sobrescrever), defina RESTORE_TARGET_NOT_EMPTY_CONFIRM=yes-i-am-sure." >&2
    exit 1
  fi
  echo "AVISO: prosseguindo contra um destino com ${TABELAS_EXISTENTES} tabela(s) existente(s) (RESTORE_TARGET_NOT_EMPTY_CONFIRM confirmado)." >&2
fi

# Verificação de integridade do arquivo ANTES de gastar tempo restaurando
# — pg_restore --list só lê o índice do dump, nunca escreve no destino.
echo "Verificando integridade do arquivo de dump..."
if ! pg_restore --list "${DUMP_FILE}" > /dev/null 2>&1; then
  echo "Recusado: ${DUMP_FILE} não parece um dump válido (pg_restore --list falhou)." >&2
  exit 1
fi

echo "Destino (redigido): $(redigir "${TARGET_DATABASE_URL}")"
echo "Restaurando ${DUMP_FILE}..."
# --no-owner --no-privileges: o dump de origem (ex.: produção na Neon)
# pertence a uma role (ex.: "neondb_owner") que normalmente NÃO existe
# no ambiente de destino (um Postgres local ou uma branch isolada
# diferente) — sem essas flags, pg_restore tenta "ALTER TABLE ... OWNER
# TO <role que não existe>" e GRANTs para a mesma role, falhando (exit
# 1) mesmo quando todo o schema e os dados foram restaurados com
# sucesso (comprovado nesta fase simulando duas roles diferentes). As
# tabelas ficam com o dono da conexão usada para restaurar — correto
# para um ambiente isolado de verificação, que nunca deve replicar
# ownership de produção.
# -1/--single-transaction: todo o restore roda numa única transação —
# qualquer erro no meio (conexão cai, Ctrl+C, falha de constraint)
# desfaz TUDO, nunca deixa o destino com uma restauração parcial.
if ! pg_restore -v -1 --no-owner --no-privileges -d "${TARGET_DATABASE_URL}" "${DUMP_FILE}"; then
  echo "Falha na restauração — ver saída do pg_restore acima. Com --single-transaction, nada foi aplicado (restauração atômica)." >&2
  exit 1
fi

echo "Restauração concluída."

# Comparação opcional de integridade contra a origem, se SOURCE_DATABASE_URL
# for informada (nunca obrigatório — nem sempre há acesso de leitura à
# origem no momento do teste de restore).
if [ -n "${SOURCE_DATABASE_URL:-}" ]; then
  if [ "${SOURCE_DATABASE_URL}" = "${TARGET_DATABASE_URL}" ]; then
    echo "Aviso: SOURCE_DATABASE_URL é igual ao destino — pulando comparação (não faria sentido)." >&2
  else
    echo "Comparando contagem de tabelas entre origem e destino..."
    TABELAS_ORIGEM=$(psql "${SOURCE_DATABASE_URL}" -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';" | tr -d ' ')
    TABELAS_DESTINO=$(psql "${TARGET_DATABASE_URL}" -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';" | tr -d ' ')
    if [ "${TABELAS_ORIGEM}" = "${TABELAS_DESTINO}" ]; then
      echo "OK: ${TABELAS_DESTINO} tabelas em ambos (origem e destino)."
    else
      echo "DIVERGÊNCIA: origem tem ${TABELAS_ORIGEM} tabelas, destino tem ${TABELAS_DESTINO}." >&2
      exit 1
    fi
  fi
fi

echo "Valide manualmente contagens de linhas específicas, FKs e 'npx prisma migrate status' antes de confiar totalmente no resultado."
