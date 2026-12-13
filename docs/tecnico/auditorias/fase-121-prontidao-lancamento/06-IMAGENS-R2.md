# 06 — Imagens e Cloudflare R2

## Estado real confirmado (verificado contra código e `git status` atuais, não apenas contra documentação prévia)

| Etapa | Estado |
|---|---|
| 120-A (validação de origem de URL) | Publicada em produção |
| 120-B (compressão) | Código publicado, **desativado por flag** (`PROPERTY_IMAGE_COMPRESSION_ENABLED`), pendente validação visual humana |
| 120-C (remoção de órfãos na edição) | Publicada em produção |
| 120-D (outbox de limpeza na exclusão de org) | Implementada e testada localmente, **não commitada, não publicada** |
| 120-E (inventário/reprocessamento de legado) | Implementada e testada localmente, **não commitada, não publicada**, reprocessamento real sempre recusado por gate |

Confirmado via `git status --short`: `prisma/schema.prisma`, a migration `20261013011821_add_platform_storage_cleanup_task/`, e todos os arquivos de `src/lib/storage-cleanup.ts`, `orphan-inventory.ts`, `legacy-reprocess.ts`, `src/app/platform/storage-cleanup/**` estão não commitados hoje.

## Upload e validação

`src/app/api/admin/upload/route.ts` + `src/lib/upload-validation.ts`: allowlist estrita de MIME (JPEG/PNG/WebP/PDF), tamanho máximo por categoria (10MB imagem, 20MB documento), **magic bytes validados de fato** (não apenas extensão/MIME do cliente), extensão+MIME+assinatura precisam coincidir. PDFs forçam `Content-Disposition: attachment`.

## Compressão (120-B)

`src/lib/property-image-processar.ts`: pipeline sharp (decode → `.rotate()` → resize ≤2048px → WebP qualidade 82), com `limitInputPixels: 60_000_000` contra decompression bomb, nunca chama `.withMetadata()` — remove EXIF/GPS como efeito colateral do reencode. Só executa quando `compressaoDeImovelHabilitada()` é verdadeiro (comparação estrita `=== "true"`). **Enquanto desativado, fotos de imóvel em produção podem reter metadados de geolocalização originais** (AUD-121-008, risco de privacidade, não de segurança do sistema).

## Ordem banco-antes-de-R2 (120-C)

Confirmada em `src/app/app/imoveis/actions.ts`: mídias/materiais antigos são lidos **antes** da transação; a transação Prisma atualiza o banco; **só depois** da confirmação, `removerObjetosR2(...)` é chamado com as URLs removidas. `removerObjetosR2` nunca lança — falha fica como órfão tolerável, nunca bloqueia a edição.

## Proteção contra remoção cross-tenant

`removerObjetosR2` (`src/lib/r2-media.ts`) só aceita chaves cujo prefixo seja `${organizationId}/` do chamador — qualquer URL fora do prefixo é silenciosamente rejeitada, nunca enviada ao SDK. Defesa em profundidade mesmo que o caller erre.

## Controle de origem de URL

`validarUrlMidiaOrganizacao` (`src/lib/branding/favicon-url.ts`): compara `origin` exato via `new URL(...)` (não `startsWith` ingênuo — evita falso positivo tipo domínio-attacker colidindo com prefixo), exige `pathname` começando com `{prefixoBase}/{organizationId}/{pasta}/`, valida nome do arquivo contra padrão UUID+extensão. Usada tanto ao salvar quanto ao servir — defesa em profundidade. **Nenhuma falha encontrada** — impede efetivamente acesso cross-tenant por manipulação de URL.

## Outbox de limpeza (120-D, local)

`src/lib/storage-cleanup.ts` + `src/app/platform/storage-cleanup/actions.ts`: retenção de 30 dias nunca contornável (`garantirElegibilidade` lança erro se chamado antes do prazo); `processarTarefaLimpeza` exige Super Admin + confirmação por slug exato + concorrência atômica (`updateMany` com WHERE condicional, incluindo recuperação de trava expirada após 10 minutos); idempotente (relista R2 antes de apagar). Migration correspondente é puramente aditiva, testada do zero em banco isolado (76/76 migrations aplicadas sem erro).

## Inventário de órfãos (120-E, local)

`src/lib/orphan-inventory.ts`: função pura, classificação por confiança (alta = organização não existe mais; média = organização existe mas objeto não referenciado + idade > 24h). Nunca exclui nada, é só relatório. Cross-check inclui `Media` e `PropertyPresentationMaterial`; limitação conhecida e documentada no próprio código: `OrganizationBranding`/`OrganizationSettings` (logo/hero) ainda não são cruzados — pode gerar falso positivo de confiança média para esses dois tipos.

`src/lib/legacy-reprocess.ts`: reprocessamento real **sempre recusado** enquanto o gate estiver desligado — corpo de reprocessamento real deliberadamente não implementado (decisão correta, fora de escopo desta fase).

## Ponto de atenção de performance (não é falha de segurança)

`inventariarObjetosOrfaos` (`legacy-e-orfaos-actions.ts:127-128`) faz `findMany` sem paginação em `Media`/`PropertyPresentationMaterial` via `prismaPlatform`. Aceitável para uma ferramenta administrativa de baixa frequência, mas vale nota se o catálogo de mídia crescer substancialmente antes de rodar o inventário.

## Pendências

- Publicação de 120-D/E (bloqueada por backup/credencial, ver `16-CHECKLIST-DE-LANCAMENTO.md`).
- Ativação da compressão (bloqueada por validação visual humana, nunca contornada).
