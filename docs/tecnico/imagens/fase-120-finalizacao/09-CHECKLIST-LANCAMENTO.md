# 09 — Checklist de lançamento

**Nenhum item desta lista foi executado nesta fase além do que está explicitamente marcado — esta fase não realizou commit, push, deploy, migration em produção, rotação de credencial nem validação visual com fotos reais.**

## Engenharia local (concluída nesta fase)

- [x] Etapa 120-D revisada, corrigida (recuperação de falha) e testada — 10/10 testes.
- [x] Etapa 120-E revisada, corrigida (materiais no inventário, soma de tamanho) e testada — 6/6 + 8/8 testes.
- [x] Regressão real (integração 120-D incompleta) encontrada e corrigida.
- [x] Scripts de backup/restore aperfeiçoados (integridade, hash, log, comparação) e retestados localmente.
- [x] Migration 120-D retestada do zero em banco isolado (76/76 migrations, estrutura confirmada).
- [x] Suíte completa: `tsc`, `lint`, `build`, `vitest` (3784 testes/196 arquivos) aprovados.
- [ ] Playwright E2E completo — em execução no momento do fechamento deste relatório; resultado em `00-RESUMO-EXECUTIVO.md`.

## Pendências operacionais antes do lançamento comercial real (nenhuma executável por esta sessão)

1. **Rotacionar a credencial Neon exposta** (duas vezes em chat) — painel Neon, gerar nova senha para `neondb_owner`.
2. **Atualizar o segredo `DATABASE_URL` na DigitalOcean** com a nova credencial, coordenado para minimizar indisponibilidade (atualizar o env var e confirmar que a app reinicia/recarrega antes de considerar concluído).
3. **Confirmar conectividade** após a rotação (`GET /api/health` continua respondendo).
4. **Gerar um backup real de produção** usando `scripts/backup-postgres.sh` (já testado, só falta a credencial real rotacionada).
5. **Testar a restauração** desse backup real em ambiente isolado, usando `scripts/restore-postgres-test.sh` (mesma ferramenta, já comprovada com dados locais).
6. **Validar visualmente a compressão** com fotos reais de imóvel autorizadas, seguindo o procedimento em `04-VALIDACAO-COMPRESSAO.md`.
7. **Revisar a migration** uma última vez antes de aplicar (já feito nesta e em fases anteriores — reconfirmar que nada mudou desde então).
8. **Publicar as Etapas 120-D/E** — commit, push, deploy, seguindo o mesmo pipeline automático já usado para 120-A/B/C.
9. **Executar smoke tests** em produção após o deploy (mesmo padrão já usado nas publicações anteriores desta fase).
10. **Confirmar a proteção das operações destrutivas** em produção: `/platform/storage-cleanup` exige Super Admin e retenção de 30 dias; nenhuma limpeza real deve ser executada sem dry-run revisado antes.

## Veredito desta fase

**ENGENHARIA LOCAL DA FASE 120 CONCLUÍDA — PENDÊNCIAS OPERACIONAIS RESERVADAS PARA A PREPARAÇÃO FINAL DO LANÇAMENTO.**
