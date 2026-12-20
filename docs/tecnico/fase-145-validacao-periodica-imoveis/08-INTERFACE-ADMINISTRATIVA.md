# 08 — Interface administrativa (Fase 145-C)

## Menu

"Validação de imóveis" — grupo "Gestão comercial", ordem alfabética
(depois de "Pipeline"), ícone `CalendarClock`. Mesmo módulo `crm` do
resto do grupo.

## Listagem — `/app/validacao-imoveis`

Gate: `PAPEIS_GESTAO_CATALOGOS` (OWNER/ADMIN/MANAGER) — decisão
gerencial (aprovar muda o cadastro público), mesmo nível de
`Características`/`Tipos de imóvel`.

### Indicadores (KPIs)

Aguardando proprietário · Aguardando análise · Confirmados ·
Atualizados · Sem resposta ou expirados (`EXPIRADO` + `FALHA_ENVIO`).

### Colunas

Código do imóvel (link para a ficha) · Imóvel · Proprietário · Corretor
responsável · Solicitado em · Última atualização · Status · Ações
("Revisar").

### Filtros

Status (todos os 9 valores do enum) · Proprietário (só quem já recebeu
alguma solicitação) · Corretor responsável · Período (data de
solicitação) · Busca por código do imóvel (campo de busca do
`DataTable` aceita só dígitos, casa contra `Property.code`).

### Paginação

`DataTable` real (server-side, `interpretarPaginacao`) — nunca retorna
todos os registros de uma vez.

## Revisão — `/app/validacao-imoveis/[id]`

Mesmo gate de permissão. Mostra:

- Status e decisão atuais.
- Para `PROPOE_ALTERACAO`: tabela de comparação (valor anterior ×
  proposta), com checkbox por campo.
- Ações disponíveis conforme a decisão:
  - `CONFIRMA_TUDO` → "Confirmar sem alteração".
  - `PROPOE_ALTERACAO` → "Aprovar tudo" / "Aprovar campos
    selecionados" (parcial).
  - `VENDIDO`/`ALUGADO`/`INDISPONIVEL`/`REMOVER_ANUNCIO` → "Aprovar e
    aplicar".
  - Sempre disponível: "Rejeitar com justificativa" (campo de texto
    obrigatório).
- Alerta de conflito quando a aprovação é recusada por edição
  concorrente, listando os campos exatos em divergência.
- Alerta quando o imóvel foi arquivado desde a solicitação (bloqueia
  qualquer aplicação).

Botões de ação usam `useTransition` + chamada direta à Server Action
(não `<form action={...}>` nativo) — ver `16-RELATORIO-FINAL.md`,
"Achado colateral", para o motivo dessa escolha ter se mostrado
acertada.

## Histórico

A própria listagem, filtrada por status concluído (`CONFIRMADO`,
`ATUALIZADO`, `REJEITADO`, `EXPIRADO`), já serve de histórico — não foi
criada uma tela separada.
