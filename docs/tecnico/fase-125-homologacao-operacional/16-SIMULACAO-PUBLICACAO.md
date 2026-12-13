# 16 — Simulação de publicação

## O que foi efetivamente testado (execução real, não hipotética)

1. **Banco isolado criado e migrado**: `imoveis_f125_simpub`, 77/77 migrations via `prisma migrate deploy`, seed completo (`prisma/seed.ts`).
2. **Build de produção com variáveis fictícias**: `npx next build` com `NODE_ENV=production`, `DATABASE_URL` apontando ao banco isolado, `AUTH_SECRET`/`PLATFORM_AUTH_SECRET` com valores fictícios gerados para o teste, `NEXT_PUBLIC_SITE_URL="http://localhost:3200"`, `ORG_SLUG`/`PUBLIC_ORG_SLUG="boccia"` (organização real do seed). **Build concluído com sucesso**, todas as rotas listadas.
3. **Inicialização real da aplicação**: `npx next start -p 3200` contra o banco isolado — processo subiu sem erro.
4. **Health check**: `GET /api/health` → `{"status":"ok"}`, HTTP 200.
5. **Rotas críticas**:
   - `GET /app/login` → HTTP 200.
   - `GET /platform/login` → HTTP 200.
   - `GET /` (resolução de tenant pelo host, `PUBLIC_ORG_SLUG=boccia`) → HTTP 200, `<title>Boccia Consultoria Imobiliária | Imobiliária</title>` — confirma que a resolução de organização pública funciona de ponta a ponta com dados reais do seed.
   - `GET /robots.txt` → conteúdo correto (`Disallow: /app/`, `/platform/`, `/api/`).

## Compatibilidade com dados existentes

O seed criou uma organização, plano, usuário administrador e catálogos completos — a aplicação serviu o site público dessa organização corretamente, confirmando que o ciclo migration→seed→build→start→serve funciona de ponta a ponta contra um banco recém-migrado.

## O que NÃO foi testado (fora do alcance desta simulação)

- Login real (exigiria preencher e submeter o formulário — não testado nesta simulação, mas já coberto pela suíte E2E completa, ver `15-TESTES.md`).
- Conectividade real com R2/Resend/Upstash — nenhuma credencial real foi fornecida; a aplicação não tentou nenhuma dessas integrações durante a simulação (nenhuma rota chamada exercitava upload/e-mail/rate-limit).
- Qualquer serviço externo real — a simulação foi inteiramente local.

## Limpeza

Processo `next start` finalizado (`pkill`), banco isolado removido (`DROP DATABASE imoveis_f125_simpub`), arquivos temporários de ambiente removidos. O projeto foi reconstruído em seguida com as configurações normais (`.env.test`) para deixar o repositório em estado consistente para os testes subsequentes.

## Conclusão

A simulação confirma, com evidência real (não suposição), que o ciclo completo de publicação (migrations → build → start → servir tráfego real) funciona corretamente contra um banco recém-provisionado, incluindo a resolução de tenant por host. Isso aumenta a confiança de que o mesmo ciclo funcionaria em produção, mas **não substitui** a execução real contra a infraestrutura da DigitalOcean/Neon, que depende da rotação de credencial (`10-CREDENCIAIS.md`).
