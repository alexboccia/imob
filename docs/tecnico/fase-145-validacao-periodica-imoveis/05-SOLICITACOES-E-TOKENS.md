# 05 — Solicitações e tokens

## Ciclo de vida da solicitação

```
AGUARDANDO_ENVIO -> (e-mail enviado) -> AGUARDANDO_PROPRIETARIO
  -> (proprietário responde) -> AGUARDANDO_ANALISE
    -> (admin aprova) -> CONFIRMADO | ATUALIZADO
    -> (admin rejeita) -> REJEITADO
  -> (prazo vence sem resposta) -> EXPIRADO
AGUARDANDO_ENVIO -> (e-mail falha) -> FALHA_ENVIO
```

`CANCELADO` existe no enum para uso administrativo futuro (ex.: cancelar
manualmente uma solicitação criada por engano) — **não há ainda uma ação
de UI que produza esse estado nesta fase**.

## Solicitação manual

`src/lib/validacao-imovel/servico.ts:solicitarValidacaoManual` — botão
"Solicitar validação ao proprietário" na ficha do imóvel
(`src/components/admin/SolicitarValidacaoButton.tsx`,
`src/app/app/imoveis/[id]/validacao-actions.ts`). Recusa: imóvel
arquivado, sem proprietário vinculado, proprietário sem e-mail,
solicitação já em aberto para o imóvel.

## Token

`src/lib/validacao-imovel/token.ts` — reaproveita
`gerarTokenAcesso`/`hashToken` de `src/lib/acesso-token.ts` (mesma
garantia: 256 bits de entropia, sha256 completo, bruto nunca
persistido). Expira em 14 dias
(`expiracaoValidacao`). **Um GET nunca consome o token** — só a
submissão (POST) consome, via `updateMany` com guarda `usedAt: null`
dentro da mesma transação que grava as decisões (uso único,
à prova de corrida).

`verificarTokenValidacao` devolve sempre a MESMA resposta genérica de
"inválido" para token inexistente, expirado ou já usado — nunca
distingue, para não ensinar a um atacante qual desses três é o caso.

## Link público

`urlPublicaValidacaoImovel` — domínio próprio ATIVO quando existe,
senão o subdomínio/caminho padrão (nunca o Host da requisição — fecha
host-header poisoning, mesma garantia de `linkConvite`/`linkRedefinicao`).

## E-mail

`src/lib/email.ts:enviarEmailValidacaoImovel` — ver
`06-TEMPLATES-DE-EMAIL.md`.
