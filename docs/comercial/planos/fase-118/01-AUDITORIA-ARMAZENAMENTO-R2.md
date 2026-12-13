# 01 — Auditoria de armazenamento Cloudflare R2

**Método**: leitura direta do código (confirmado), sem nenhum upload real de teste e sem acesso ao bucket de produção. Preço oficial consultado direto na página da Cloudflare em 2026-10-12.

## Como as fotos são enviadas, processadas e armazenadas (confirmado no código)

- Fluxo: navegador → `POST /api/admin/upload` (`src/app/api/admin/upload/route.ts`) → Cloudflare R2, via AWS S3 SDK (`src/lib/r2.ts:14-18`). **Não há URL pré-assinada** — o próprio servidor Next.js faz o upload para o R2.
- A rota autentica, resolve a organização, exige `R2_BUCKET_NAME`/`R2_PUBLIC_URL`, valida a pasta e o papel do usuário, aplica rate limit, valida o arquivo (`validarArquivo()`, `src/lib/upload-validation.ts`) e só então grava.
- A chave do objeto é gerada no servidor (`${organizationId}/${pasta}/${uuid}.${extensao}`, `route.ts:161`) — **nunca** o nome original do arquivo enviado pelo usuário.

## Formatos aceitos (confirmado)

`image/jpeg`, `image/png`, `image/webp`, `application/pdf` (`src/lib/upload-validation.ts:75-80`). Validação em 3 camadas: assinatura binária (magic bytes) + extensão + pasta de destino. Nenhum SVG, GIF, AVIF, HEIC ou vídeo é aceito.

## Compressão/redimensionamento — achado central

**Fotos de imóvel são armazenadas SEM NENHUM processamento** — confirmado por leitura direta: a rota de upload só aplica `sharp` (resize para WebP) quando `pasta === "hero"` (banner da home institucional). Para a pasta `imoveis`, o buffer validado vai para o R2 exatamente como chegou do navegador (`route.ts:139,164-173`).

- **Tamanho máximo por foto**: 10 MB (`LIMITE_TAMANHO_BYTES.imagem`, `src/lib/upload-validation.ts:13-21`) — rejeitado com HTTP 413 acima disso.
- **Nenhuma versão adicional (thumbnail) é gerada nem armazenada** — confirmado pelo schema (`model Media` tem um único campo `url`, sem `thumbnailUrl`) e pelo código de mapeamento (`src/lib/property-mapper.ts:349-351`, cópia 1:1 do que foi enviado). Miniaturas que aparecem na interface são geradas **em tempo de requisição** pelo otimizador de imagem do próprio Next.js (`next/image`), nunca armazenadas como arquivo adicional no R2.

**Implicação direta de custo**: o tamanho real armazenado por foto é inteiramente determinado pelo que o navegador do corretor envia — pode variar de algumas centenas de KB (foto de celular já comprimida) até os 10 MB do limite (foto de câmera profissional sem compressão). **Não há garantia nem controle de tamanho médio real hoje.**

## Exclusão de arquivos e risco de órfãos — achado de risco real

- Existe **apenas um** mecanismo de exclusão real no R2 em todo o código: `limparMidiasOrfas()` (`src/app/app/manutencao/actions.ts:14-88`) — uma ação manual, restrita a papéis de manutenção, que varre só o prefixo `{organizationId}/imoveis/` e apaga objetos sem `Media` correspondente há mais de 24h. **Não roda automaticamente** (sem cron/fila encontrada).
- **Editar um imóvel e remover uma foto NUNCA apaga o objeto no R2** — confirmado por comentário explícito no próprio código (`src/app/app/imoveis/actions.ts:325-329`): a remoção é só da linha `Media` no banco. O mesmo vale para materiais de apresentação (PDFs).
- **Excluir uma organização inteira (`deletarOrganization`, `src/app/platform/organizations/[id]/actions.ts:397-467`) nunca chama o R2** — o cascade de banco apaga todas as linhas `Media`, mas os arquivos ficam no R2 para sempre, e depois da exclusão da organização nem o `limparMidiasOrfas()` consegue mais ser executado contra ela (exige sessão ativa dentro da organização). **Isto é uma fonte real e hoje irrecuperável de armazenamento órfão**, fora das pastas `hero/`, `perfil/`, `usuarios/`, `site/`, `materiais/` (nunca varridas por nenhuma ferramenta existente).
- Upload que completa no R2 mas cujo formulário de imóvel nunca é salvo também gera órfão (mitigado só parcialmente pelo `limparMidiasOrfas()`, e só para a pasta `imoveis/`).

**Nenhuma duplicação de arquivo foi encontrada** (um arquivo por foto, sem versões derivadas) — mas o risco de acúmulo de lixo (órfãos nunca limpos) é real e cresce com o tempo, especialmente a cada organização excluída.

## CDN / cache

- Servido via `next/image` apontando direto para a URL pública do R2 (`R2_PUBLIC_URL`), com otimização/redimensionamento feita pelo Next.js em tempo de requisição — não há cache customizado configurado (`images.minimumCacheTTL` não foi definido em `next.config.ts`, usa o padrão do Next).
- Nenhuma camada de CDN explícita em frente ao R2 foi encontrada no código. Se `R2_PUBLIC_URL` for um domínio customizado dentro de uma zona Cloudflare, o cache de borda da própria Cloudflare se aplicaria automaticamente — **isso é uma configuração de infraestrutura fora do repositório, NÃO VERIFICADO**.
- O upload não define `CacheControl` no objeto (`PutObjectCommand`, sem esse campo) — qualquer cache depende de padrões do R2/Cloudflare/Next, não de uma política explícita do produto.

## Preço oficial — Cloudflare R2 (fonte: https://developers.cloudflare.com/r2/pricing/, consultado 2026-10-12)

| Item | Preço |
|---|---|
| Armazenamento Standard | **US$ 0,015 / GB-mês** (média do pico diário em 30 dias) |
| Operações Classe A (escrita/listagem) | US$ 4,50 / milhão — **1 milhão grátis/mês** |
| Operações Classe B (leitura) | US$ 0,36 / milhão — **10 milhões grátis/mês** |
| Egress (saída de dados) | **Gratuito**, sempre (via Workers API, S3 API ou domínio `r2.dev`) |
| Camada gratuita permanente | 10 GB-mês de armazenamento Standard + 1M operações Classe A + 10M operações Classe B |

`DeleteObject`/`DeleteBucket`/`AbortMultipartUpload` são gratuitos (não contam como operação cobrada).

## Cenários de armazenamento — fórmula e exemplos

`armazenamento_por_imóvel = fotos_por_imóvel × tamanho_médio_por_foto`. Três cenários de tamanho médio (nenhum medido, nenhum confirmado — ilustrativos, baseados no limite técnico de 10 MB e em práticas comuns de smartphone/câmera):

| Cenário | Tamanho médio/foto |
|---|---:|
| Conservador (foto de celular já comprimida) | 0,8 MB |
| Esperado (mix de celular/câmera, pouca otimização) | 2 MB |
| Alto consumo (câmera profissional, quase sem compressão) | 5 MB |

### Armazenamento por imóvel (MB)

| Fotos/imóvel | Conservador (0,8MB) | Esperado (2MB) | Alto (5MB) |
|---:|---:|---:|---:|
| 5 | 4 MB | 10 MB | 25 MB |
| 10 | 8 MB | 20 MB | 50 MB |
| 20 | 16 MB | 40 MB | 100 MB |
| 30 | 24 MB | 60 MB | 150 MB |

### Custo mensal de armazenamento R2 para 1.000 imóveis nesse perfil (US$, antes da camada gratuita de 10 GB)

`custo = (imóveis × MB_por_imóvel / 1024) × US$0,015/GB-mês`

| Fotos/imóvel | Conservador | Esperado | Alto |
|---:|---:|---:|---:|
| 5 | 1.000×4MB=3,9GB → **US$0,06/mês** | 1.000×10MB=9,8GB → **US$0,15/mês** | 1.000×25MB=24,4GB → **US$0,37/mês** |
| 10 | 7,8GB → **US$0,12/mês** | 19,5GB → **US$0,29/mês** | 48,8GB → **US$0,73/mês** |
| 20 | 15,6GB → **US$0,23/mês** | 39GB → **US$0,59/mês** | 97,7GB → **US$1,47/mês** |
| 30 | 23,4GB → **US$0,35/mês** | 58,6GB → **US$0,88/mês** | 146,5GB → **US$2,20/mês** |

**Leitura**: mesmo no cenário de "alto consumo" com 30 fotos por imóvel e 1.000 imóveis simultâneos (acima do limite PREMIUM atual), o custo de armazenamento R2 fica abaixo de US$2,20/mês — **o armazenamento de fotos não é, isoladamente, um fator limitante de custo nas escalas discutidas na Fase 117**, mesmo subindo os limites propostos. O fator de risco real não é o custo de storage, e sim o **acúmulo de órfãos nunca limpos** (crescimento sem controle, sem relação com o que está realmente em uso) descrito acima.

### Operações (uploads/visualizações)

Com os limites gratuitos (1M Classe A, 10M Classe B por mês), a operação de upload de fotos (Classe A) e a visualização via `next/image` (Classe B, mas cada requisição do Next ao R2 só ocorre uma vez por cache-miss, não por visita) dificilmente excedem a camada gratuita nas escalas de clientes discutidas nesta fase — **não há dado de tráfego real para confirmar isso com precisão (NÃO VERIFICADO)**, mas a ordem de grandeza (milhares de uploads/mês mesmo com centenas de imóveis) está muito abaixo dos milhões inclusos gratuitamente.

## Conversão ilustrativa para reais

Nenhuma cotação oficial do dia foi confirmada com segurança nesta pesquisa (fontes encontradas divergem e a maioria está desatualizada). Como referência **ilustrativa, não oficial**, usando ~R$5,10/US$1 (ordem de grandeza observada em fonte de meados de 2026, **NÃO VERIFICADO para a data de hoje**): os valores acima ficam, no cenário de alto consumo com 30 fotos, em torno de **R$11,20/mês** para 1.000 imóveis. Recomenda-se confirmar a cotação do dia antes de qualquer decisão orçamentária formal.
