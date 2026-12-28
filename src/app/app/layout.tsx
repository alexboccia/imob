import { ExternalLink } from "lucide-react";
import { headers } from "next/headers";
import { auth, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteUrl, resolverBasePath } from "@/lib/site-url";
import { resolverBaseUrlPublica } from "@/lib/platform/organization-domain";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { AdminMobileNav } from "@/components/admin/AdminMobileNav";
import { AdminSidebarNav } from "@/components/admin/AdminSidebarNav";
import { SidebarColapsavel } from "@/components/admin/SidebarColapsavel";
import { BuscaGlobal } from "@/components/admin/BuscaGlobal";
import type { ChaveIconeNav } from "@/components/admin/icones-nav";
import { PAPEL_USUARIO_LABEL } from "@/lib/format";
import { hasModule } from "@/lib/entitlements";
import { logActivity } from "@/lib/activity-log";
import { listarOrganizacoesAcessiveis } from "@/lib/organizacoes-do-usuario";
import { SeletorOrganizacao } from "@/components/admin/SeletorOrganizacao";
import {
  temPapel,
  PAPEIS_RESOLUCAO_IDENTIDADE,
  PAPEIS_GESTAO_CONFIGURACOES,
  PAPEIS_FINANCEIRO,
  PAPEIS_PERFIL_PUBLICO_PROPRIO,
} from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";

// Reorganização do menu lateral — grupos nomeados e recolhíveis,
// substituindo o respiro visual sem título da Fase 63. A ORDEM desta
// lista É a ordem final exibida (agruparItensNav, src/lib/nav-grupos.ts,
// preserva a ordem de primeira aparição de cada `grupo`) — dentro de
// cada grupo, os itens entram em ordem alfabética do rótulo, por
// decisão aprovada explicitamente (nunca calculada em runtime: um rótulo
// como "Tipos de imóvel" não deve reordenar sozinho se um dia ganhar
// acento ou maiúscula diferente).
const TODOS_NAV_LINKS: {
  href: string;
  label: string;
  modulo?: string;
  papeis?: ReadonlySet<string>;
  // Fase 62 — apelido do ícone no mapa de src/components/admin/icones-nav.ts.
  // String, não componente: esta lista atravessa a fronteira servidor →
  // cliente (sidebar e menu mobile são componentes de cliente).
  icone: ChaveIconeNav;
  // Título do grupo recolhível. Ausente = fora de grupo (só o Dashboard,
  // fixo no topo, nunca recolhível).
  grupo?: string;
}[] = [
  { href: "/app", label: "Dashboard", icone: "dashboard" },

  // GESTÃO COMERCIAL — o trabalho comercial do dia a dia.
  { href: "/app/agenda", label: "Agenda", modulo: "crm", icone: "agenda", grupo: "Gestão comercial" },
  { href: "/app/clientes", label: "Clientes", modulo: "crm", icone: "clientes", grupo: "Gestão comercial" },
  { href: "/app/imoveis", label: "Imóveis", icone: "imoveis", grupo: "Gestão comercial" },
  // Fase 35 — a carteira financeira do corretor. Mesmo portão de módulo
  // do resto do CRM e NENHUM recorte por papel: o saldo é pessoal, a
  // consulta filtra pelo membro da sessão, e todo mundo que participa de
  // uma comissão tem direito à própria resposta.
  {
    href: "/app/minhas-comissoes",
    label: "Minhas comissões",
    modulo: "crm",
    icone: "comissoes",
    grupo: "Gestão comercial",
  },
  { href: "/app/pipeline", label: "Pipeline", modulo: "pipeline", icone: "pipeline", grupo: "Gestão comercial" },
  // Fase 145 — aprovação das respostas do proprietário à validação
  // periódica de imóveis. Mesmo módulo "crm" do resto do grupo (é
  // trabalho comercial de acompanhamento, não um catálogo).
  {
    href: "/app/validacao-imoveis",
    label: "Validação de imóveis",
    modulo: "crm",
    icone: "validacao-imoveis",
    grupo: "Gestão comercial",
  },

  // CADASTROS E ORGANIZAÇÃO — catálogos por organização.
  {
    href: "/app/caracteristicas",
    label: "Características",
    icone: "caracteristicas",
    grupo: "Cadastros e organização",
  },
  // Fase 24 — fila de identificação. Único item deste grupo com recorte
  // por PAPEL, e não só por módulo: um BROKER não decide a qual cliente
  // pertence um contato ambíguo, então o item não existe para ele. Isso
  // é higiene de interface — quem controla o acesso são a página e a
  // action, que verificam o papel no servidor.
  {
    href: "/app/captacoes",
    label: "Contatos a identificar",
    modulo: "crm",
    papeis: PAPEIS_RESOLUCAO_IDENTIDADE,
    icone: "captacoes",
    grupo: "Cadastros e organização",
  },
  // Fase 38 — junto dos outros catálogos por organização, e com o
  // mesmo portão de leitura: um corretor precisa reconhecer os
  // empreendimentos que vai selecionar no cadastro do imóvel.
  {
    href: "/app/empreendimentos",
    label: "Empreendimentos",
    icone: "empreendimentos",
    grupo: "Cadastros e organização",
  },
  { href: "/app/tipos-imovel", label: "Tipos de imóvel", icone: "tipos-imovel", grupo: "Cadastros e organização" },

  // GESTÃO E CONTROLE — leitura gerencial e administração de pessoas.
  // Analytics comercial (Fase 5) — mesmo portão de módulo das outras
  // telas de CRM: é uma agregação de Interaction, exatamente o dado que
  // Clientes/Pipeline/Agenda já mostram linha a linha.
  { href: "/app/analytics", label: "Analytics", modulo: "crm", icone: "analytics", grupo: "Gestão e controle" },
  {
    href: "/app/auditoria",
    label: "Auditoria",
    papeis: PAPEIS_GESTAO_CONFIGURACOES,
    icone: "auditoria",
    grupo: "Gestão e controle",
  },
  // Fase 148 — Central de Integrações Imobiliárias. Mesmo recorte de
  // Auditoria logo acima: quem administra integrações com portais
  // externos é quem já administra o resto da configuração comercial.
  // Posição alfabética dentro do grupo (Analytics, Auditoria,
  // Integrações, Usuários) — a ordem de exibição É a ordem deste array
  // (agruparItensNav, src/lib/nav-grupos.ts, não ordena em runtime).
  {
    href: "/app/integracoes",
    label: "Integrações",
    papeis: PAPEIS_GESTAO_CONFIGURACOES,
    icone: "integracoes",
    grupo: "Gestão e controle",
  },
  { href: "/app/usuarios", label: "Usuários", icone: "usuarios", grupo: "Gestão e controle" },

  // CONFIGURAÇÕES — o contrato da imobiliária com o produto.
  // Fase 27 — recortado por PAPEIS_FINANCEIRO: um gestor comercial não
  // responde pelo contrato.
  {
    href: "/app/assinatura",
    label: "Assinatura",
    papeis: PAPEIS_FINANCEIRO,
    icone: "assinatura",
    grupo: "Configurações",
  },
  // Fase 25 — fecha a dívida que a Fase 24 deixou registrada ao criar o
  // recorte por papel. /app/configuracoes JÁ recusa quem não é
  // OWNER/ADMIN (gate de página da Fase 23), mas o item continuava no
  // menu: um corretor clicava e recebia "apenas administradores podem
  // alterar". Oferecer uma porta e negá-la na entrada é pior que não
  // mostrar a porta.
  //
  // /app/usuarios e /app/manutencao continuam visíveis para todos DE
  // PROPÓSITO: as duas telas renderizam conteúdo real e útil em modo
  // somente-leitura, não uma recusa.
  {
    href: "/app/configuracoes",
    label: "Configurações",
    papeis: PAPEIS_GESTAO_CONFIGURACOES,
    icone: "configuracoes",
    grupo: "Configurações",
  },
  { href: "/app/manutencao", label: "Manutenção", icone: "manutencao", grupo: "Configurações" },
  // Autoatendimento do próprio perfil público — separado de
  // "Configurações" de propósito: manter a própria identidade no site
  // não é gestão de pessoas. Só aparece para quem pode ter perfil
  // público; um assistente não vê a porta, porque não pode entrar (ver
  // PAPEIS_PERFIL_PUBLICO_PROPRIO).
  {
    href: "/app/meu-perfil",
    label: "Meu perfil público",
    papeis: PAPEIS_PERFIL_PUBLICO_PROPRIO,
    icone: "meu-perfil",
    grupo: "Configurações",
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    return children;
  }

  const organizationId = session.user.organizationId;
  // Links fora do alcance do papel são REMOVIDOS, não desabilitados: o
  // cadeado "Pro" convida a assinar um plano, enquanto um item que este
  // usuário jamais poderá abrir só anunciaria que existe uma tela que
  // não é dele.
  // Resolvido UMA vez, fora do filtro: o papel é o mesmo para todos os
  // links, e um await dentro do callback nem seria válido.
  const papel = await papelAtual();
  const NAV_LINKS = TODOS_NAV_LINKS.filter(
    (link) => !link.papeis || temPapel(papel, link.papeis)
  );
  const modulosHabilitados = new Map<string, boolean>();
  if (organizationId) {
    for (const link of NAV_LINKS) {
      if (link.modulo && !modulosHabilitados.has(link.modulo)) {
        modulosHabilitados.set(link.modulo, await hasModule(organizationId, link.modulo));
      }
    }
  }

  // Fase 26 — organizações acessíveis por esta identidade. UMA consulta
  // por requisição (cache() dentro do helper), no layout, e não por
  // componente: o seletor precisa da lista inteira e nenhuma outra tela
  // precisa dela.
  const organizacoes = await listarOrganizacoesAcessiveis(session.user.id);

  // "Ver site" precisa do slug da organização (a sessão só carrega
  // organizationId) — busca direta, Organization não é tenant-scoped.
  const organization = organizationId
    ? await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { slug: true },
      })
    : null;
  const siteUrl = organization
    ? getSiteUrl(resolverBasePath(organization.slug) || "/")
    : null;

  async function logoutAction() {
    "use server";
    if (session!.user.organizationId) {
      await logActivity({
        organizationId: session!.user.organizationId,
        userId: session!.user.id,
        entity: "Session",
        action: "logout",
      });
    }
    // redirectTo relativo ("/app/login") deixava o Auth.js decidir sozinho
    // a origem absoluta do redirect — e em produção, atrás de domínio
    // customizado, isso aterrissava sempre em NEXT_PUBLIC_SITE_URL
    // (demo.syntaks.com.br), não no domínio que a pessoa estava usando.
    // Resolvendo explicitamente pelo Host da requisição (mesmo mecanismo
    // seguro de resolverBaseUrlPublica — nunca confia cego no header, só
    // em domínios CUSTOM/ACTIVE já confirmados no banco) o "Sair" volta
    // pro mesmo domínio em que a pessoa estava.
    const baseUrl = await resolverBaseUrlPublica((await headers()).get("host"));
    await signOut({ redirectTo: `${baseUrl}/app/login` });
  }

  // Uma lista só para sidebar e menu mobile: `liberado` (portão de
  // módulo) e o ícone resolvidos uma vez, no servidor, para os dois nunca
  // divergirem.
  const itensNav = NAV_LINKS.map((link) => ({
    href: link.href,
    label: link.label,
    liberado: !link.modulo || Boolean(modulosHabilitados.get(link.modulo)),
    icone: link.icone,
    grupo: link.grupo,
  }));

  return (
    <div className="min-h-screen flex">
      {/* hidden md:flex — abaixo de md (768px) a sidebar fixa (224px) não
          cabe mais numa viewport mobile sem espremer o conteúdo principal
          a quase nada (achado histórico, documentado em várias telas desta
          mesma pasta: ~136-151px de coluna real útil em 360-375px). Nesse
          intervalo, AdminMobileNav assume a navegação via header
          compacto + Sheet — desktop/tablet largo (>=768px) continua
          exatamente como antes, sem nenhuma mudança visual.

          A alça de ocultar/expandir (SidebarColapsavel) só existe aqui,
          desktop — o menu mobile já tem o próprio mecanismo de
          abrir/fechar via Sheet, não precisa de outro. */}
      <SidebarColapsavel>
        {/* O nome da imobiliária ATUAL no topo — antes havia só a
            palavra "Painel", que não dizia em qual tenant a pessoa
            estava. Com multi-org isso deixou de ser detalhe estético. */}
        <SeletorOrganizacao
          organizacoes={organizacoes}
          organizationIdAtual={organizationId ?? undefined}
        />
        {siteUrl && (
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 text-sm text-gray-600 hover:text-gray-900 border-b"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Ver site
          </a>
        )}
        {/* Busca global (Fase 86) — só com tenant resolvido: sem
            organizationId não há o que buscar, e a rota da busca exige o
            mesmo requireOrganizationId() do resto do painel. */}
        {organizationId && (
          <div className="border-b px-4 py-2">
            <BuscaGlobal capturaAtalho />
          </div>
        )}
        <AdminSidebarNav itens={itensNav} />
        <div className="px-4 py-4 border-t text-sm">
          <p className="font-medium truncate">{session.user?.name}</p>
          <p className="text-gray-500 truncate">
            {PAPEL_USUARIO_LABEL[session.user?.role ?? ""] ?? session.user?.role}
          </p>
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="link"
              className="mt-2 h-auto p-0 text-destructive"
            >
              Sair
            </Button>
          </form>
        </div>
      </SidebarColapsavel>
      {/* min-w-0: sem isso, um flex item nunca encolhe abaixo da largura
          intrínseca do conteúdo — uma tabela larga "empurra" a página
          inteira em vez de rolar dentro do próprio overflow-x-auto (bug
          pré-existente, reproduzido em /app/imoveis e /app/usuarios antes
          desta correção, não só em /app/clientes). */}
      <div className="min-w-0 flex-1 flex flex-col">
        <AdminMobileNav
          navLinks={itensNav}
          siteUrl={siteUrl}
          userName={session.user?.name}
          userRoleLabel={PAPEL_USUARIO_LABEL[session.user?.role ?? ""] ?? session.user?.role ?? ""}
          logoutAction={logoutAction}
          organizacoes={organizacoes}
          organizationIdAtual={organizationId ?? undefined}
        />
        {/* p-4 md:p-6: mobile ganha um pouco mais de largura útil de volta
            (16px vs 24px de cada lado) — modesto, mas soma com a sidebar
            oculta pra devolver a maior parte da viewport ao conteúdo. */}
        <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
      </div>
      <Toaster />
    </div>
  );
}
