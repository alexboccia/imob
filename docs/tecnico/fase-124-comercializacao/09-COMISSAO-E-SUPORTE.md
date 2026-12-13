# 09 — Comissão e telefone de suporte

## Comissão — interface administrativa implementada nesta fase

A Fase 122 criou a infraestrutura (schema, validação, Server Actions) sem nenhuma tela. Confirmado nesta fase que não havia interface administrativa, e implementada uma, conforme o briefing autorizou explicitamente ("se houver infraestrutura de backend, mas faltar interface administrativa claramente definida, implementar uma interface simples e coerente com o CRM existente").

### O que foi feito

`src/components/admin/ComissaoConfiguracaoForm.tsx` (novo) — card pequeno e isolado em `/app/configuracoes`, mesmo padrão de `MeuPerfilPublicoForm.tsx` (`useActionState`, estado de pendência, alerta de sucesso/erro). Deliberadamente **fora** do formulário grande de Configurações (contato/identidade visual) — é um dado financeiro, de preocupação diferente.

A tela deixa explícito, no próprio texto, que o percentual nunca é aplicado automaticamente — nenhuma regra de cálculo automático foi criada ou sugerida à UI.

### Homologação

| Item | Resultado |
|---|---|
| Interface de configuração | Implementada — card em `/app/configuracoes` |
| Persistência | Confirmada (Fase 122 + revalidada) |
| Permissões | `PAPEIS_GESTAO_CONFIGURACOES` (mesmo portão do resto de Configurações) |
| Validação | Zero, negativo, >100, 3 casas decimais recusados — mensagem específica |
| Isolamento | Confirmado por teste multi-tenant (E2E novo + integração já existente) |
| Compatibilidade com negociações | Confirmado — nunca reescreve `commissionValue` existente |
| Ausência de efeitos retroativos | Confirmado — mesmo teste acima |

### Testes novos

- `tests/e2e/configuracoes.spec.ts` — 2 testes novos: salva e persiste após reload (com confirmação de isolamento entre ORG_A e ORG_B), e valor inválido é recusado com mensagem específica. Ambos aprovados.
- Testes de integração/unitários já existentes da Fase 122 (15 testes) continuam aprovados sem alteração.

### Nenhuma regra automática criada

Confirmado — nenhuma lógica de cálculo de comissão foi conectada a esta configuração; ela permanece um dado configurável, sem efeito automático sobre nenhuma negociação.

## Telefone de suporte

Reconfirmado nesta fase (sem alteração de código, porque nenhuma era necessária): `PlatformSettings.supportPhone` continua a única fonte, sem fallback hardcoded. Busca repetida por padrões de telefone brasileiro em `src/components`/`src/app` encontra só o mesmo placeholder de formulário já identificado na Fase 122 (`"5511999998888"`, exemplo de preenchimento, não valor real). **Nenhum número foi alterado.**
