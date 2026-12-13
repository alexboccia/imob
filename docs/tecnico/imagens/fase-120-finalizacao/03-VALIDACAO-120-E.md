# 03 — Validação da Etapa 120-E (legado e órfãos)

## Status: CONCLUÍDO E TESTADO LOCALMENTE (inventário sempre só leitura; reprocessamento real sempre recusado nesta rodada)

## Inventário de fotos legadas

- `inventariarFotosLegadas(organizationId)` — sempre disponível, só leitura, Super Admin apenas. **Sem alteração nesta fase** — já funcionava corretamente.

## Reprocessamento sob demanda

- `reprocessarFotosLegadas` — gate `LEGACY_REPROCESS_ENABLED` (ausente, desligado) checado **antes** de qualquer outra validação. Testado nesta fase novamente (reexecução da suíte): mesmo com o gate manualmente ligado em teste e confirmação correta, a função recusa (o reencode retroativo de verdade nunca foi implementado — é um ponto de extensão documentado, não uma funcionalidade real). **Preservada a decisão de não executar reprocessamento em massa.**

## Inventário de objetos órfãos — melhorias reais desta fase

| Item do briefing | Status | O que mudou |
|---|---|---|
| Dry-run | ✅ Concluído e testado | Sem alteração — já era só leitura |
| **Relatórios de armazenamento** | ✅ **Completado nesta fase** | `RelatorioOrfaos` ganhou `tamanhoAltaConfiancaBytes`/`tamanhoMediaConfiancaBytes` — antes só listava candidatos individuais, sem soma agregada |
| **Validação de prefixos** | ✅ **Melhorado nesta fase** | Cruzamento agora também inclui `PropertyPresentationMaterial.url`, reduzindo um falso positivo já conhecido (materiais em uso apareciam como "confiança média") |
| Proteção contra exclusão entre organizações | ✅ Concluído e testado (nenhuma exclusão real existe nesta ferramenta — é só leitura) | O inventário nunca exclui nada; a classificação por `organizationId` extraído do prefixo da chave garante que um objeto nunca é atribuído à organização errada |
| Monitoramento | ✅ Concluído e testado | Cada execução do inventário é registrada em `PlatformAuditLog` (`STORAGE_ORPHAN_INVENTORY_RUN`), com contagens agregadas — nunca dado pessoal, nunca chave individual |
| Tratamento de falhas | ✅ Concluído e testado | Falha ao consultar o R2 é capturada e logada, nunca propagada como erro não tratado |
| Ferramentas administrativas seguras | ✅ Concluído e testado | `requirePlatformOperator()` + `temPapelPlataforma`, mesma proteção de toda a área `/platform` |

## Limitação conhecida que PERMANECE (dita explicitamente, não escondida)

O cruzamento ainda não inclui `OrganizationBranding` (logo/favicon) nem `OrganizationSettings` (imagem de hero por organização). Um objeto dessas duas pastas, em uso real, ainda poderia aparecer incorretamente como candidato de "confiança média" se o inventário for executado. **Isto não é um risco de exclusão incorreta** — o inventário nunca exclui nada automaticamente, é só um relatório para revisão humana — mas é uma imprecisão de classificação que vale corrigir numa fase futura, se a ferramenta vier a ser publicada e usada com regularidade.

## Testes executados nesta fase

```
npm run test
```
`tests/integration/legacy-e-orfaos.test.ts`: **6/6 testes aprovados** (5 pré-existentes + 1 novo, de materiais de apresentação em uso). `src/lib/orphan-inventory.test.ts`: **8/8 testes aprovados** (7 pré-existentes + 1 novo, de soma de tamanho).

## O que NÃO foi implementado nesta fase (deliberado, fora de escopo)

- Reencode retroativo real de fotos legadas — continua só o gate, nunca a execução.
- Quarentena de órfãos antes de remoção definitiva — continua não implementada, registrada como proposta em fases anteriores.
- Cruzamento com `OrganizationBranding`/`OrganizationSettings` — registrado como limitação conhecida, não corrigido (ver acima).
