# 06 — Template de e-mail

`src/lib/email.ts:enviarEmailValidacaoImovel`.

## Conteúdo

- Logotipo da imobiliária (`OrganizationSettings.logoUrl`) quando
  configurado; senão, o nome em destaque.
- Nome do proprietário.
- Quantidade de imóveis pendentes.
- Botão "Confirmar informações dos meus imóveis" → link público.
- Aviso de validade (14 dias, uso único).
- Rodapé com o nome da imobiliária.

## Formato

HTML (tabela/inline styles, compatibilidade ampla de clientes de
e-mail) + texto puro no mesmo envio (`cliente.emails.send({ html, text })`).

**Deliberadamente SEM as cores `oklch()` do tema da organização**
(`src/lib/branding/temas.ts`): esse formato de cor não tem suporte
confiável em clientes de e-mail (Outlook em particular) — o botão usa
uma cor azul fixa, segura em qualquer cliente. O logotipo (quando
configurado) é a identidade visual que efetivamente atravessa para o
e-mail.

## Remetente

`resolverRemetente(organizationId)` — domínio próprio
(`OrganizationEmailDomain`, status `ACTIVE`) quando existir, senão
`RESEND_FROM_EMAIL` global. Mesma função já usada por
`enviarEmailContato`/`enviarEmailConviteOwner`.

## Bloqueio da Demo

Checagem explícita de `organization.isDemo` ANTES de qualquer tentativa
de envio — não existe guard automático central (cada função de e-mail
decide por si, mesmo padrão de `enviarEmailContato`).

## Segurança

`link` (contém o token bruto) nunca é passado como contexto de
`logger.error` em caso de falha de envio — só a mensagem genérica de
erro é logada.

## Lembrete

Reaproveita o MESMO template/assunto — não existe um segundo texto
"isto é um lembrete". O link do lembrete usa um TOKEN NOVO (rotacionado
no mesmo lote, ver `10-AUTOMACAO-E-LEMBRETES.md`), porque só o hash do
token original foi persistido.
