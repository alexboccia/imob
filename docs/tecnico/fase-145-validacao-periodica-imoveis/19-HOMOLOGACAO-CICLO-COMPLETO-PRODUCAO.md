# 19 — Homologação do ciclo completo em produção (continuação de 00-18)

Este documento REGISTRA, sem substituir nada anterior: os arquivos 00 a
18 continuam válidos como histórico das decisões e correções
anteriores. Aqui está exclusivamente esta rodada — a homologação
integral do ciclo em produção e os bloqueadores reais encontrados (e
corrigidos) no caminho.

## 1. Achado crítico: a organização Boccia não estava marcada `isDemo`

Ao tentar homologar o ciclo completo, a primeira tentativa de
"Solicitar validação" não devolveu o link de simulação esperado. A
investigação revelou que `Organization.isDemo` (schema: `@default(false)`,
nenhum script jamais setou `true` para a Boccia) estava `false` para a
organização usada em TODOS os smoke tests desta sessão
(`demo.syntaks.com.br`).

**Consequência real**: toda vez que "Solicitar validação ao
proprietário" foi testado nesta sessão com um e-mail fictício, o
sistema tentou um envio REAL via Resend — mitigado só por mera
coincidência de convenção: todos os e-mails de teste usados seguiram o
padrão `@example.invalid` (domínio reservado pela RFC 2606, nunca
resolve de verdade), então nenhuma pessoa real recebeu nada. Mas a
proteção de código ("Demo nunca envia e-mail real") simplesmente não
estava em vigor para essa organização.

**Correção aplicada**: o proprietário da conta confirmou e executou
pessoalmente, via Neon:
```sql
UPDATE "Organization" SET "isDemo" = true WHERE slug = 'boccia';
```
Efeito limitado e já mapeado por grep completo do código-fonte: afeta
exclusivamente `enviarEmailDeContato` (Fase 126, e-mail do formulário
de contato do site público) e `enviarEmailValidacaoImovel` (Fase 145).
Nenhum outro comportamento (billing, entitlements, UI) depende deste
campo. Reversível a qualquer momento.

## 2. Bug real corrigido: Demo não conseguia demonstrar o fluxo completo

Mesmo com `isDemo=true`, uma segunda tentativa revelou outro problema:
`criarLoteEEnviar` tratava "não enviei por ser Demo" e "não enviei por
falha real" (sem `RESEND_API_KEY`, por exemplo) de forma IDÊNTICA —
ambos jogavam o status para `FALHA_ENVIO`. Como a página pública só
aceita solicitações em `AGUARDANDO_PROPRIETARIO`, a Demo nunca
conseguia de fato demonstrar resposta e aprovação — o link existia,
mas nunca funcionava.

**Correção** (commit `968d140`): `enviarEmailValidacaoImovel` passou a
devolver um `motivo` (`"demo" | "sem_api_key" | "sem_remetente" |
"falha_envio"`). Só quando `motivo === "demo"`, o lote avança como se
tivesse sido enviado (`AGUARDANDO_PROPRIETARIO`) e o link fica
disponível na mensagem de sucesso da ação, rotulado como simulação —
nunca por e-mail de verdade, nunca para uma organização real (falha
real continua em `FALHA_ENVIO`, sem mudança de comportamento).

## 3. Bug real corrigido: hidratação quebrada na listagem administrativa

Com o link de simulação funcionando, a tentativa de abrir "Revisar" na
listagem de `/app/validacao-imoveis` simplesmente não navegava — sem
nenhuma mensagem, só um React error #418 (minificado) no console.

**Causa raiz**: `columns.tsx` formatava `createdAt`/`updatedAt` com
`new Date(...).toLocaleDateString("pt-BR")`, sem `timeZone` explícito —
dependente do fuso PADRÃO do runtime onde roda. Servidor (container da
DigitalOcean) e navegador de quem acessa podem ter fusos diferentes, e
uma data perto da meia-noite produz um texto diferente em cada um
(dia anterior vs. seguinte), quebrando a hidratação. O próprio arquivo
`fuso-horario.ts` já documentava exatamente esse risco — só não tinha
sido seguido nesta tela.

**Correção** (commit `523c8c0`): datas formatadas em `page.tsx`, no
servidor, com `formatarDataNoFuso(valor, fuso)` — fuso explícito da
organização (`buscarFusoOrganizacao`), nunca o fuso ambiente de quem
renderiza. `columns.tsx` recebe a string já pronta.

**Validado localmente antes de publicar**: um `PropertyValidationRequest`
com `createdAt` deliberadamente cruzando a meia-noite entre UTC e
America/Sao_Paulo reproduziu zero erros de hidratação após a correção,
e o link "Revisar" voltou a navegar.

**Pendência registrada, fora do escopo desta correção**:
`auditoria/columns.tsx`, `platform/organizations/columns.tsx` e
`platform/audit/columns.tsx` compartilham o mesmo padrão arriscado —
não corrigidos aqui, candidatos a uma auditoria dedicada futura.

## 4. Homologação do ciclo completo — evidências reais

Executado em produção (`demo.syntaks.com.br`, organização Boccia,
imóvel real "Cobertura alugada na Vila Olímpia", código 100047), com
dados fictícios:

1. **Vinculação**: criado um cliente fictício ("Proprietario
   Homologacao Final 145", papel Proprietário, e-mail
   `@example.invalid`) e vinculado ao imóvel pela seção Proprietário.
2. **Solicitação**: "Solicitar validação ao proprietário" — toast
   confirmou o envio e devolveu o link de simulação (Demo).
3. **Resposta do proprietário**: link aberto num contexto de navegador
   SEM NENHUMA sessão (simulando um visitante real) — página pública
   renderizada com a identidade visual da imobiliária (Altiora),
   decisão "Preciso atualizar informações" escolhida, preço de
   locação proposto de R$ 8.500 para R$ 9.000, com observação.
   Confirmação "Suas informações foram recebidas..." exibida.
4. **Análise do corretor**: `/app/validacao-imoveis` mostrou
   "Aguardando análise: 1"; a tela de revisão (`Revisar`) comparou
   corretamente valor anterior (8500) contra a proposta (9000).
5. **Aprovação**: "Aprovar tudo" — aplicado sem erro.
6. **Atualização do anúncio**: confirmado tanto no cadastro
   administrativo (`#precoAluguel` = R$ 8.500,00 → **R$ 9.000,00**)
   quanto na ficha pública do imóvel (HTML contém "9.000").
7. **Auditoria**: `/app/auditoria` registrou toda a cadeia com
   detalhes reais —
   `proprietario_vinculado` (diff de `ownerId`),
   `solicitado_manual` (`totalImoveis: 1`),
   `respondido_proprietario` (`decisao: PROPOE_ALTERACAO`, userId "—"
   — confirma que a resposta pública nunca é atribuída a um usuário
   do sistema),
   `validacao_aprovada_campos` (diff real: **`rentPrice: 8500 → 9000`**).

Nenhum erro de página (`pageerror`) em nenhuma das etapas.

## 5. Restauração dos dados de teste

- Preço de locação do imóvel restaurado para R$ 8.500,00 — confirmado
  no cadastro e na ficha pública.

  **Nota de processo**: a primeira tentativa de restauração usou
  `fill("8500")` diretamente no campo de preço, que é MASCARADO em
  centavos (`CampoMoeda`, dígitos puros, não um valor decimal) — o
  resultado foi **R$ 85,00**, não R$ 8.500,00. Erro identificado por
  verificação pós-ação (reabri a ficha e conferi o valor, prática já
  padrão nesta sessão) e corrigido imediatamente preenchendo
  `"850000"` (dígitos em centavos). Registrado aqui porque é exatamente
  o tipo de erro silencioso que só aparece numa homologação real, nunca
  em testes automatizados que não verificam o valor final exibido.
- Vínculo do proprietário fictício removido da ficha do imóvel.
- Cliente fictício "Proprietario Homologacao Final 145" arquivado
  (nunca excluído — preserva o histórico e a reversibilidade).
- Histórico de auditoria preservado integralmente (ActivityLog nunca
  tem rota de exclusão no produto — nada a fazer aqui além de não
  mexer).

## 6. Periodicidade 30–180 dias

Reconfirmado sem alterações: `PERIODICIDADE_MINIMA_DIAS`/
`PERIODICIDADE_MAXIMA_DIAS` (`configuracao.ts`) seguem aplicados tanto
na validação client-side quanto na Server Action, com testes dedicados
cobrindo os limites exatos (30, 180, 29 rejeitado, 181 rejeitado,
decimais rejeitados) desde a entrega original da Fase 145. Nada deste
item dependia da correção dos bugs 1-3 acima.

## 7. Scheduled Job — status

Permanece **NÃO configurado** nesta sessão — depende de uma ação
exclusiva do proprietário da conta no painel da DigitalOcean (sem
acesso funcional a `doctl`/`gh` aqui). Procedimento exato, tela por
tela, documentado em `17-ESTABILIZACAO-FINAL.md`, seção 4 — reconfirmado
sem mudanças (endpoint, variável de ambiente e header seguem os mesmos
do código atual). Configuração a ser conduzida na próxima etapa,
conforme combinado.

## 8. Gates finais

- TypeScript, ESLint: limpos em cada um dos 3 commits desta rodada
  (`968d140`, `523c8c0`).
- `npx vitest run`: 229 arquivos / 4084 testes, duas vezes (antes e
  depois do fix de hidratação).
- `npm run build`: produção, limpo.
- Homologação visual e funcional real em produção: toda a seção 4
  acima.

## 9. Veredito

**FASE 145 — VALIDAÇÃO PERIÓDICA DE IMÓVEIS IMPLEMENTADA, TESTADA E
HOMOLOGADA EM PRODUÇÃO, COM O CICLO COMPLETO (vinculação → solicitação
→ resposta → análise → aprovação → atualização do anúncio → auditoria)
CONFIRMADO PONTA A PONTA COM DADOS FICTÍCIOS.**

Único item ainda pendente, fora do alcance de código: o Scheduled Job
da automação periódica, que depende de uma configuração manual no
painel da DigitalOcean (próxima etapa, por combinado).
