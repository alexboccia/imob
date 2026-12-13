# 03 — Inventário funcional completo

## Mapa real de módulos (confirmado via `find`, não presumido)

- `/app/**`: pipeline, recuperar-senha, trial-expirado, captacoes, trocar-organizacao, meu-perfil, caracteristicas, convite, manutencao, usuarios, minhas-comissoes, empreendimentos, agendamentos, tipos-imovel, novos-contatos, agenda, imoveis, redefinir-senha, clientes, login, assinatura, suspenso, analytics, configuracoes.
- `/platform/**`: organizations, storage-cleanup, operators, plans, audit, login, configuracoes.
- `/[orgSlug]/**` (site público): anuncie, favoritos(+comparar), politica-de-privacidade, contato, corretores, imoveis, vendidos.
- `/api/**`: og-image, auth, health, platform, admin (bairros, busca-global, diagnostics, imoveis, upload, geocode), imoveis (favoritos, sugestoes, comparar), analytics, debug.

## 1. Gestão de imobiliárias (organizations)

`src/app/platform/organizations/[id]/actions.ts` (876 linhas).

- **`alterarPlano`**: troca de plano com guard de downgrade (nunca permite se uso atual > novo limite para PROPERTIES/USERS/CRM_CLIENTS); cria/reaproveita `Subscription` TRIALING atomicamente.
- **`suspenderOrganization`/`ativarOrganization`**: apenas `Organization.active`, nenhum dado apagado.
- **`estenderTrial`**: estende fim de trial.
- **`atualizarOverrides`**: overrides de preço/limites por organização.
- **`deletarOrganization`**: hard delete definitivo, confirmação por digitação do slug exato, transação única que cria `PlatformStorageCleanupTask` **antes** de qualquer delete (se falhar, nada é apagado), cascata manual em ordem respeitando FKs, `User` nunca é apagado (só o vínculo `OrganizationMember`). **Sem teste de integração dedicado** (AUD-121-004).

**Avaliação: parcial** — lógica sólida, mas a operação mais destrutiva do sistema não tem cobertura automatizada.

## 2. Gestão de usuários

`src/app/app/usuarios/actions.ts` (515 linhas). Convite por e-mail com token único; `verificarLimiteUsuarios` antes de criar; só OWNER concede papel OWNER; `garantirNaoUltimoAdminAtivo` impede remover o último admin ativo; usuário não pode autoescalar nem autodesativar; troca de senha por admin derruba sessões. Papéis: `OWNER, ADMIN, MANAGER, BROKER, ASSISTANT`. Revogação via `SUSPENDED`, nunca exclusão de `User`.

**Avaliação: parcial** — lógica bem protegida, mas guardas críticas (último admin, autoescalação) não têm teste de integração dedicado encontrado.

## 3. Imóveis

`src/app/app/imoveis/actions.ts` (463 linhas). `criarImovel`/`atualizarImovel` checam limites de plano (PROPERTIES/PHOTOS_PER_PROPERTY) antes de persistir; sincroniza locais próximos por identidade; remove objetos R2 órfãos só depois da transação de banco confirmar (Fase 120-C). **Não existe exclusão real de `Property`** na UI — ciclo de vida é só por `PropertyStatus` (AUD-121-012).

**Avaliação: parcial** — cadastro/edição/publicação robustos e bem testados; exclusão real ausente (pode ser intencional).

## 4. CRM

`src/app/app/clientes/actions.ts` (3160 linhas) — módulo mais extenso do sistema. Cobre clientes/leads, histórico de interações, negociações completas (participantes, pagamentos, propostas, histórico de estágio), atribuição/transferência de responsável. 14+ arquivos de teste de integração diretamente ligados.

**Avaliação: pronto** — maior cobertura de teste do repositório.

## 5. Pipeline

Projeção de `PropertyInterest`, gate real usa `hasModule(organizationId, "crm")`, não o módulo `"pipeline"` cadastrado no catálogo — regra comercial "fora do BASICO" não é efetiva na prática (AUD-121-002).

**Avaliação: não pronto** quanto à segmentação comercial pretendida (a feature em si funciona).

## 6. Administração da plataforma

Gestão de tenants, planos (CRUD separado da atribuição), operadores, auditoria (`PlatformAuditLog`, alimentado consistentemente por `logPlatformActivity` em praticamente toda action sensível). Storage-cleanup/legacy-reprocess/orphan-inventory (Fase 120-D/E): implementados e testados localmente (29 casos de teste), **não publicados em produção** (arquivos e migration não commitados).

**Avaliação: pronto** para administração geral; **não pronto para produção** especificamente a Fase 120-D/E (por definição, não publicada).

## 7. Outros módulos reais confirmados

Captações (leads de aquisição), Empreendimentos, Agendamentos/Agenda (visitas), Catálogos configuráveis (tipos de imóvel, características), Novos contatos (triagem), Comissões (cálculo, participação, pagamento — bem testado), Analytics (tenant + público), Configurações (branding, 8 arquivos de teste), Assinatura (visão informativa, sem contratação self-service), Manutenção (ferramentas internas), Site público completo (vitrine, favoritos, comparador, corretores, contato).

## Resumo de prontidão por módulo

| Módulo | Estado |
|---|---|
| Gestão de imobiliárias | Parcial (sem teste da exclusão) |
| Gestão de usuários | Parcial (guardas críticas sem teste dedicado) |
| Imóveis | Parcial (sem exclusão real na UI) |
| CRM | Pronto |
| Pipeline | Não pronto (segmentação comercial inefetiva) |
| Administração da plataforma | Pronto (exceto Fase 120-D/E, não publicada) |
| Demais módulos (captações, empreendimentos, agenda, comissões, analytics, site público) | Pronto, com cobertura de teste real confirmada |

Cobertura de testes no repositório: ~278 arquivos de teste (unitário + integração + E2E), cobrindo a maioria dos módulos.
