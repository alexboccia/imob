# 01 — Correções realizadas

## 1. Regressão real encontrada: integração 120-D estava incompleta localmente

**Causa raiz**: na fase de publicação parcial (Fase 120-deploy), a chamada que cria `PlatformStorageCleanupTask` dentro de `deletarOrganization` foi revertida deliberadamente (a migration não foi publicada em produção). Essa reversão nunca foi desfeita localmente depois — o resultado era que a Etapa 120-D, apesar de "implementada", estava na prática incompleta: a própria suíte de testes já existente (`tests/integration/storage-cleanup.test.ts`) falhava ao rodar a suíte completa, porque o teste espera que excluir uma organização crie a tarefa, e a função real não fazia mais isso.

**Como foi encontrado**: ao rodar `npm run test` como primeira ação desta fase (antes de qualquer alteração), antes de assumir que "tudo já estava testado e passando" — exatamente a disciplina de nunca confiar em relatório anterior sem reverificar.

**Correção**: reaplicada a criação da tarefa dentro da transação de `deletarOrganization` (`src/app/platform/organizations/[id]/actions.ts`) e o link de navegação em `src/app/platform/layout.tsx` — ambos com o comentário atualizado explicando que a reversão anterior foi só para a publicação em produção (schema não migrado), não uma remoção definitiva do trabalho local.

**Teste de regressão**: suíte completa reexecutada, 0 falhas.

## 2. Recuperação de falha por reinício do processo (120-D) — gap real, não coberto antes

**Causa raiz**: o guard de concorrência de `processarTarefaLimpeza` só permitia travar uma tarefa que estivesse `PENDENTE` ou `FALHOU`. Se o processo do servidor morresse entre travar a tarefa (`EM_PROCESSAMENTO`) e concluir, a tarefa ficaria travada **permanentemente**, sem nenhum caminho de recuperação automática — exatamente o cenário "reinício da aplicação durante uma operação" que este briefing pede para revisar.

**Correção**: `src/app/platform/storage-cleanup/actions.ts` — o guard agora também aceita retomar uma tarefa `EM_PROCESSAMENTO` cujo `updatedAt` seja mais antigo que 10 minutos (limiar generoso, muito maior que o tempo real de uma varredura+remoção, pra nunca confundir uma execução de verdade em andamento com uma travada morta).

**Teste de regressão**: novo teste "recuperação de falha: tarefa travada em EM_PROCESSAMENTO há mais de 10 minutos pode ser retomada" — passou. O teste pré-existente de concorrência real (trava recente, não expirada) continua passando sem alteração, confirmando que a proteção contra concorrência de verdade não foi enfraquecida.

## 3. Inventário de órfãos (120-E) não cruzava materiais de apresentação — falso positivo conhecido, agora reduzido

**Causa raiz**: `inventariarObjetosOrfaos` só comparava objetos do bucket contra `Media.url` — um material de apresentação (`PropertyPresentationMaterial.url`, pasta `materiais`) em uso real apareceria incorretamente como candidato de "confiança média".

**Correção**: `src/app/platform/storage-cleanup/legacy-e-orfaos-actions.ts` agora também consulta `PropertyPresentationMaterial` e cruza suas URLs contra os objetos do bucket.

**Limitação que permanece** (não resolvida nesta correção, registrada explicitamente): `OrganizationBranding` (logo/favicon) e `OrganizationSettings` (hero) ainda não são cruzados — um objeto dessas pastas em uso real ainda poderia aparecer como falso positivo de confiança média. Ver `03-VALIDACAO-120-E.md`.

**Teste de regressão**: novo teste "nunca classifica como órfão um objeto referenciado por PropertyPresentationMaterial real" — passou.

## 4. Relatório de órfãos sem soma de tamanho (120-E) — funcionalidade incompleta

**Causa raiz**: o briefing desta fase pede "relatórios de armazenamento" para o inventário de órfãos — a estrutura existente (`RelatorioOrfaos`) listava candidatos individuais com tamanho, mas não oferecia uma soma agregada, obrigando quem fosse usar o relatório a somar manualmente.

**Correção**: `src/lib/orphan-inventory.ts` — `RelatorioOrfaos` ganhou `tamanhoAltaConfiancaBytes`/`tamanhoMediaConfiancaBytes`, calculados automaticamente.

**Teste de regressão**: novo teste "soma o tamanho em bytes por categoria de confiança" — passou.

## 5. Scripts de backup/restore sem verificação de integridade nem registro (120-backup-neon)

**Causa raiz**: os scripts criados na fase anterior (`scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`) geravam/restauravam arquivos mas não verificavam se o dump era válido antes de confiar nele, não calculavam hash de integridade, e não mantinham nenhum registro de execução — itens explicitamente pedidos nos briefings de backup ("hash de integridade", "registro de execução", "verificação de integridade").

**Correções em `scripts/backup-postgres.sh`**:
- Redação da connection string em qualquer saída/log (nunca usuário/senha, só host/formato).
- `pg_restore --list` executado imediatamente após o dump, pra confirmar que o arquivo é válido antes de declarar sucesso.
- Hash SHA-256 do arquivo, impresso e registrado.
- Log estruturado (`backups/backup-log.jsonl`) com timestamp, origem redigida, arquivo, tamanho, hash, versão da ferramenta e resultado — nunca segredo, nunca dado pessoal.

**Correções em `scripts/restore-postgres-test.sh`**:
- Redação da connection string de destino em qualquer saída.
- `pg_restore --list` do arquivo de dump ANTES de tentar restaurar (falha rápido se o arquivo estiver corrompido, sem gastar tempo).
- Comparação opcional de contagem de tabelas entre origem e destino (`SOURCE_DATABASE_URL`, se informada) — valida de forma automatizada que a estrutura restaurada corresponde à origem.

**Teste de regressão**: ambos os scripts reexecutados de ponta a ponta contra o Postgres local (dump → verificação de integridade → hash → restore → comparação de tabelas) — tudo funcionou, evidência em `05-BACKUP-E-RECUPERACAO.md`.

## O que NÃO foi alterado (fora do escopo de correção, funcionando como já estava)

- O gate de compressão (`PROPERTY_IMAGE_COMPRESSION_ENABLED`, desligado) — nenhuma mudança, permanece desligado (ver `04-VALIDACAO-COMPRESSAO.md`).
- A trava de reprocessamento de legado (`LEGACY_REPROCESS_ENABLED`, desligado e sem implementação real por trás) — nenhuma mudança.
- `limparMidiasOrfas` (ferramenta de manutenção pré-existente) — não foi tocada, mesma decisão de prudência já registrada na fase anterior.
