# 04 — Configurações por organização

## Tela

`/app/configuracoes`, seção "Validação de imóveis"
(`src/components/admin/ValidacaoImoveisConfiguracaoForm.tsx`), abaixo do
card de Comissão. Mesmo gate de permissão da página
(`PAPEIS_GESTAO_CONFIGURACOES`).

## Campos

- **Ativar validação automática** — `Switch`, nasce desligado em toda
  organização (inclusive as já existentes).
- **Periodicidade** — campo numérico + `Slider` complementar
  sincronizados pelo mesmo estado (nunca podem divergir). 30–180 dias
  livres, nunca um enum fechado.
- **Enviar lembrete** — `Switch`.
- **Prazo do lembrete** — só aparece com o lembrete ligado; dois botões
  (7/15 dias), nunca outro valor.

## Validação

- Cliente: os controles já restringem o intervalo (`min`/`max` do
  slider e do input numérico).
- Servidor (obrigatória, nunca confia só no cliente):
  `validarPeriodicidadeDias`/`validarPrazoLembrete`
  (`src/lib/validacao-imovel/configuracao.ts`) — rejeita não-inteiro,
  fora do intervalo, NaN/Infinity, e qualquer valor de lembrete que não
  seja 7 ou 15.

## Persistência

`src/app/app/configuracoes/validacao-imoveis-actions.ts` —
`buscarConfiguracaoValidacaoImoveis`/`salvarConfiguracaoValidacaoImoveis`,
upsert em `OrganizationSettings`, log de auditoria
(`property_validation_settings_updated`) com antes/depois dos 4 campos,
na mesma transação do upsert.

`propertyValidationEnabledAt` é setado para "agora" só na transição
desligado → ligado (nunca ao religar sem ter desligado); limpo ao
desligar. Ver `02-REGRAS-DE-NEGOCIO.md` para o motivo (piso de
elegibilidade).

## Teste

- Unitários: `configuracao.test.ts` (22 casos — limites, valores
  intermediários, decimais, NaN, lembrete 7/15 vs. qualquer outro).
- Homologação visual: confirmada via Playwright (ciclo completo, ver
  `14-TESTES-E-HOMOLOGACAO.md`) — periodicidade alterada pela UI real,
  persistida, refletida no processamento.
