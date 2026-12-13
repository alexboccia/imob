# 04 — Validação da compressão (Sharp + WebP)

## Status: VALIDAÇÃO AUTOMATIZADA COMPLETA — VALIDAÇÃO VISUAL HUMANA COM FOTOS REAIS PENDENTE (bloqueante, não contornada)

`PROPERTY_IMAGE_COMPRESSION_ENABLED` permanece **desligada** nesta fase — nenhuma mudança a essa decisão.

## Validações executadas com as amostras disponíveis (sintéticas, nunca fotos reais)

| Verificação pedida pelo briefing | Resultado |
|---|---|
| WebP qualidade 82 | ✅ Confirmado — `IMOVEL_QUALIDADE_WEBP = 82` aplicado, saída sempre `image/webp` |
| Largura máxima 2048px | ✅ Confirmado — testado com imagem maior (redimensiona) e menor (não amplia) que o teto |
| Proporção | ✅ Confirmado — preservada em todos os casos, inclusive panorâmico (sem `fit: cover`) |
| Orientação | ✅ Confirmado — `.rotate()` corrige antes do resize/encode, testado com EXIF orientation=6 |
| **Nitidez** | ⚠️ Só testável de forma automatizada de forma limitada — ver nota abaixo |
| **Cores** | ⚠️ Idem |
| Remoção de EXIF/GPS | ✅ Confirmado por teste real (embute EXIF via `sharp().withMetadata()`, confirma ausência total no resultado) |
| Imagens horizontais | ✅ Confirmado |
| Imagens verticais | ✅ Confirmado (via correção de orientação) |
| Fotografias panorâmicas | ✅ Confirmado (proporção larga preservada) |
| Arquivos inválidos | ✅ Confirmado — bytes não-imagem e buffer vazio rejeitados sem exceção não tratada |
| Compatibilidade com galerias | ✅ Confirmado — nenhuma mudança no componente de galeria; WebP já era aceito antes desta fase |

## Nota sobre "nitidez" e "cores" — por que a automação tem limite real

Um teste automatizado pode confirmar que o pipeline não corrompe a imagem (decodifica, redimensiona, reencoda e o resultado é um WebP válido com as dimensões certas) — e isso foi feito, inclusive com uma imagem sintética de gradiente+ruído (mais representativa de textura real do que uma cor sólida, ver `src/lib/property-image-processar.test.ts`, descrição do achado sobre por que um xadrez perfeito foi descartado como amostra). **O que um teste automatizado não consegue substituir é o julgamento humano sobre "esta foto de imóvel real continua parecendo boa o suficiente para vender o imóvel"** — isso depende de ver fotos reais, com iluminação real, texturas reais (reboco, madeira, tecido), e decidir se qualidade 82/2048px é o ponto certo ou precisa de ajuste.

## Procedimento objetivo preparado para quando houver fotos reais autorizadas

1. Reunir uma amostra de 8-12 fotos reais e autorizadas, cobrindo: sala, fachada, cozinha, banheiro, um ambiente com pouca luz, um ambiente com muito detalhe (ex.: estante, azulejo padronizado), pelo menos 2 verticais e 2 horizontais.
2. Habilitar temporariamente `PROPERTY_IMAGE_COMPRESSION_ENABLED=true` **só em ambiente local**, nunca em produção para este teste.
3. Fazer upload de cada foto pela interface real (`/app/imoveis/[id]`, campo de fotos) e comparar lado a lado: arquivo original vs. o que foi de fato salvo no R2 local/MinIO/storage de teste.
4. Critérios de aprovação: sem perda perceptível de nitidez em zoom normal de galeria; sem alteração perceptível de cor (comparar especialmente tons de pele em fotos com pessoas, se houver, e tons neutros de parede); sem artefato de blocagem visível em áreas de gradiente suave (céu, parede lisa); proporção idêntica à original.
5. Se aprovado: manter os parâmetros atuais (82/2048px) e then decidir, com o proprietário, quando ativar `PROPERTY_IMAGE_COMPRESSION_ENABLED=true` em produção.
6. Se reprovado em algum critério: ajustar `IMOVEL_QUALIDADE_WEBP`/`IMOVEL_LARGURA_MAXIMA_ARMAZENADA` (`src/lib/property-image-limits.ts`) e repetir o teste — nunca ativar em produção sem repetir esta validação depois de qualquer ajuste de parâmetro.

## Testes automatizados reexecutados nesta fase

```
npm run test
```
`src/lib/property-image-processar.test.ts`: **13/13 testes aprovados** (12 pré-existentes + 1 novo, de conteúdo com gradiente/ruído). `src/lib/property-image-limits.test.ts`: **3/3 testes aprovados** (gate desligado por padrão, reconfirmado).

## Confirmação

**Nenhuma validação visual foi declarada aprovada nesta fase.** Essa é, explicitamente, a única pendência que continua bloqueante para ativar a compressão em produção — tudo o que a automação consegue provar já foi provado.
