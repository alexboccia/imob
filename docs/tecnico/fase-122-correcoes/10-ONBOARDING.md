# 10 — Onboarding de imobiliárias

Mapeado para: item 13 do briefing (status: **revisado; nenhum problema técnico comprovado encontrado para corrigir**).

## Revisão feita

Revisada a jornada completa já documentada pela Fase 121 (`docs/tecnico/auditorias/fase-121-prontidao-lancamento/10-ONBOARDING.md`): criação da organização (dois caminhos — self-service via `/cadastro` e via Super Admin), atribuição de plano, criação do OWNER, convite de corretores, configuração inicial, primeiro acesso. Reconfirmado código por código (não apenas a leitura do relatório anterior):

- `src/lib/bootstrap-organizacao.ts` — papel OWNER sempre derivado no servidor, nunca de formulário; trial sempre calculado a partir de `Plan.trialDays`, nunca de input.
- `src/app/app/usuarios/actions.ts` (`convidarUsuario`) — checagem de limite de plano antes de criar convite, consistente com o resto do produto.
- Nenhuma senha temporária em texto claro em nenhum caminho (hash de UUID aleatório + `active:false`, confirmado de novo).

## Nenhum problema técnico comprovado encontrado

A auditoria da Fase 121 já havia classificado onboarding como "parcialmente pronto" só pela **ausência de self-service de billing** — uma decisão de modelo de negócio (vendas assistidas vs. self-service), não um defeito de implementação. Revisando o código diretamente nesta fase, não foi encontrado nenhum bug real na jornada existente que justificasse uma correção — a consistência entre criação/administrador/convites/plano/permissões/configuração inicial/primeiro acesso já estava correta.

## O que não foi feito, e por quê

- **Nenhuma organização real foi criada** (restrição explícita do briefing).
- **Nenhum plano vigente foi alterado**.
- **Nenhum fluxo de upgrade/downgrade self-service foi criado** — isso dependeria da arquitetura de billing (seção 09), que está só preparada, nunca integrada.

## Conclusão

Este item permanece no estado descrito pela Fase 121: tecnicamente consistente, com a única pendência real sendo uma decisão de modelo de negócio (self-service de billing), não uma correção de código. Nenhuma alteração foi necessária.
