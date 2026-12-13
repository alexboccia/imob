# 11 — Checklist pré-deploy (para a publicação futura das Etapas 120-D/E)

**Nenhum item desta lista foi executado como parte de um deploy nesta fase — esta fase não realizou deploy.**

## Pré-requisitos

- [x] Mecanismo de backup/restore lógico comprovado funcional (ambiente local/isolado).
- [x] Migration da Etapa 120-D auditada e confirmada aditiva/segura.
- [x] Scripts de backup/restore criados e testados, com guardas de segurança.
- [ ] Plano Neon real confirmado (não verificável nesta sessão).
- [ ] Backup real de produção executado pelo menos uma vez (não verificável nesta sessão).
- [ ] Restauração de um backup real de produção testada contra ambiente isolado (não verificável nesta sessão).
- [ ] Política de retenção/criptografia/registro formalizada (não decidida nesta sessão).

## Critério de início para aplicar a migration 120-D em produção

Só depois que os três itens não marcados acima (plano confirmado, backup real executado, restauração real testada) estiverem resolvidos por alguém com acesso à conta Neon — **não antes**.

## Critério de conclusão desta fase

- [x] Nenhuma migration aplicada em produção.
- [x] Nenhum deploy realizado.
- [x] Nenhum commit/push realizado.
- [x] Drift pré-existente preservado.
- [x] Implementação local das Etapas 120-D/E preservada, intocada.
- [x] Nenhuma operação destrutiva (reset, drop em produção, mudança de plano, exclusão de branch Neon, limpeza de R2, reprocessamento, Imobiliária Demo) foi executada.
- [x] Teste de restauração realizado com sucesso em ambiente isolado.
- [x] Documentação completa entregue em `docs/tecnico/banco/fase-120-backup-neon/`.

## Veredito desta fase

**ESTRATÉGIA DE BACKUP DEFINIDA — RESTAURAÇÃO NÃO COMPROVADA (contra produção real).** A restauração FOI comprovada contra um ambiente equivalente/isolado — a ressalva é especificamente sobre produção real, que esta sessão não tinha como acessar. Ver `00-RESUMO-EXECUTIVO.md` para o relatório completo.
