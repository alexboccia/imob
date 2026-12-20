# 07 — Interface do proprietário

## Rota

`src/app/[orgSlug]/validar-imovel/[token]/page.tsx` — pública, sem
conta, `noindex, nofollow`. Mora sob `[orgSlug]` de propósito (ver
`01-DIAGNOSTICO-ARQUITETURA.md`).

## Segurança da página

- Resolve a organização pelo SLUG da URL e, separadamente, pelo TOKEN.
  Se os dois não baterem (token de outra organização usado com um slug
  diferente), devolve a MESMA mensagem genérica de inválido — nunca
  confirma que o token em si é real.
- GET nunca consome o token nem altera nada — só lê e exibe (inclusive
  seguro contra verificadores automáticos de link de provedor de
  e-mail, que abrem a URL sozinhos).

## Conteúdo exibido por imóvel

Código, título, localização (bairro — cidade), preço de venda e/ou
locação (snapshot no momento da solicitação, não o estado atual).

## Opções de decisão

Confirmar tudo certo · Preciso atualizar informações · Vendido ·
Alugado · Indisponível temporariamente · Remover anúncio.

## Campos editáveis (quando "Preciso atualizar informações")

Preço de venda, preço de locação, condomínio, IPTU, área total, área
útil, dormitórios, suítes, banheiros, vagas, observações livres.

**Subconjunto deliberado** do cadastro completo (não reaproveita o
schema/zod de `property-mapper.ts`) — formulário simples e numérico,
não o cadastro inteiro (fotos, características, endereço). Ver
pendências em `16-RELATORIO-FINAL.md`.

## Envio

Um único envio cobre TODOS os imóveis do lote (uma decisão por imóvel),
via `enviarRespostaValidacao` (`src/app/[orgSlug]/validar-imovel/[token]/actions.ts`)
→ `responderValidacaoProprietario` (`src/lib/validacao-imovel/resposta.ts`).

## Mensagem final

"Suas informações foram recebidas e serão analisadas pela imobiliária
responsável." — texto exato do pedido.

## Identidade visual

Herda o header/footer do site público da organização (mesma marca,
cores, navegação) — não é uma página isolada sem contexto.
