# 08 — Compressão de imagens (revalidação)

## Configuração aprovada — confirmada inalterada

`src/lib/property-image-limits.ts`: largura máxima 2048px, qualidade WebP 82. `src/lib/property-image-processar.ts`: pipeline sharp (decode → `.rotate()` → resize → WebP), nunca chama `.withMetadata()` (remove EXIF/GPS como efeito colateral), `limitInputPixels: 60_000_000` contra decompression bomb. Nenhum destes valores foi alterado nesta fase nem na Fase 122.

## Feature flag — confirmada desativada

```
grep -rn "PROPERTY_IMAGE_COMPRESSION_ENABLED" .env.example .env.test
```
**Nenhum resultado** — a flag não está definida em nenhum arquivo de ambiente deste repositório, e `compressaoDeImovelHabilitada()` faz comparação estrita (`=== "true"`), então sua ausência resulta em `false`. **Compressão permanece desativada**, exatamente como exigido.

## Testes automatizados revalidados

`src/lib/property-image-processar.test.ts` (13 testes) e `src/lib/property-image-limits.test.ts` (3 testes) rodados nesta fase, isoladamente e em conjunto com os demais testes de imagem/R2 da Fase 120 — todos aprovados, sem alteração necessária:

| Item testado | Cobertura |
|---|---|
| Upload | `src/app/api/admin/upload/route.ts` — rota não alterada, testes de `upload.test.ts` revalidados na suíte completa |
| Compressão | Pipeline sharp testado com imagens sintéticas (incluindo o caso de gradiente+ruído da Fase 120, que substituiu o caso de xadrez perfeito adversarial) |
| Orientação | `.rotate()` aplicado antes do resize — testado |
| Proporção | Resize preserva aspect ratio — testado |
| Galerias | Fora do escopo direto deste módulo (galeria é `property-mapper.ts`, não alterado) |
| URLs | `validarUrlMidiaOrganizacao` — inalterado, testado em `property-mapper.test.ts` |
| Headers | `Content-Disposition`/`Content-Type` da rota de upload — inalterado |
| Arquivos inválidos | `upload-validation.test.ts` — magic bytes, allowlist de MIME, inalterado |
| Falhas de processamento | Testado — `logger.warn` em caso de falha, upload original ainda é salvo (fail-soft) |
| Compatibilidade com fotos existentes | Fotos já armazenadas nunca são reprocessadas retroativamente — comportamento inalterado |

## Nenhuma ativação em produção

Nenhuma variável de ambiente foi alterada em nenhum ambiente real. A validação visual humana com fotografias reais autorizadas **continua pendente** — não contornada, não simulada, não presumida como concluída.

## Veredito desta etapa

Integração da compressão revalidada sem regressão; feature flag confirmada desativada; pendência de validação visual humana permanece registrada, sem alteração de status.
