import Link from "next/link";
import { Building2, CalendarClock, KanbanSquare, Megaphone, ShieldCheck, Users, Wallet } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { agoraEmMs } from "@/lib/tempo";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { LeadForm } from "./LeadForm";

const PROBLEMAS = [
  { titulo: "Informação espalhada", texto: "Cada corretor guarda contato de cliente no próprio celular — perdido quando ele sai." },
  { titulo: "Negociação esquecida", texto: "Oportunidade perdida porque ninguém percebeu que o cliente ficou tempo demais sem retorno." },
  { titulo: "Divulgação trabalhosa", texto: "Divulgar um imóvel exige designer ou tempo que o corretor não tem sobrando." },
  { titulo: "Zero visibilidade comercial", texto: "O gestor não sabe o que cada corretor tem na carteira nem de onde vêm os leads." },
  { titulo: "Retrabalho constante", texto: "O mesmo dado de imóvel digitado de novo em cada canal onde ele é divulgado." },
];

const FUNCIONALIDADES = [
  {
    Icone: KanbanSquare,
    titulo: "Pipeline visual, sem negociação esquecida",
    texto:
      "Cada negociação mostra em qual etapa está e há quanto tempo — com base no histórico real de mudança de etapa, nunca na \"última edição\". Interessado → Visita → Proposta → Ganho/Perdido.",
    imagem: "/screenshots/institucional/pipeline.png",
  },
  {
    Icone: Wallet,
    titulo: "Visibilidade real da operação",
    texto:
      "Portfólio, disponibilidade e oportunidades sempre à vista — sem planilha manual. Veja de onde vêm os leads e o que cada corretor tem na carteira.",
    imagem: "/screenshots/institucional/imoveis-admin.png",
  },
  {
    Icone: Megaphone,
    titulo: "Divulgação pronta em segundos",
    texto:
      "A partir de uma foto real já cadastrada, o sistema compõe a imagem para Instagram Feed, Story ou WhatsApp com preço, bairro e características reais do imóvel. Sem IA alterando a foto.",
    imagem: "/screenshots/institucional/divulgacao.jpg",
  },
];

const COMO_FUNCIONA = [
  { titulo: "Conheça a plataforma", texto: "Demonstração guiada com o produto real, sem dado fictício genérico." },
  { titulo: "Configure sua imobiliária", texto: "Identidade visual, equipe e permissões em minutos." },
  { titulo: "Cadastre seus imóveis", texto: "Catálogo único, já publicado automaticamente no seu site." },
  { titulo: "Gerencie e acompanhe", texto: "Negociação, agenda e comissão sob controle, todos os dias." },
];

const FAQ = [
  {
    pergunta: "O sistema cadastra imóveis para venda e locação?",
    resposta: "Sim, os dois — inclusive imóveis que aceitam ambas as finalidades, com preços tratados separadamente.",
  },
  {
    pergunta: "É possível personalizar a identidade visual do meu site?",
    resposta: "Sim — logotipo e cores próprios no site da sua imobiliária, independente da marca Syntaks.",
  },
  {
    pergunta: "Meus dados ficam misturados com os de outras imobiliárias?",
    resposta:
      "Não — isolamento total entre imobiliárias por arquitetura, validado em testes automatizados ao longo do desenvolvimento.",
  },
  {
    pergunta: "Tem integração com portais de anúncio (ZAP, VivaReal etc.)?",
    resposta:
      "Com ZAP e VivaReal diretamente, não. Hoje a integração gratuita funciona com o CRECI Brasil e o EIMOVEL — o imóvel cadastrado no sistema já sai publicado automaticamente nesses portais.",
  },
  {
    pergunta: "Como funciona a demonstração?",
    resposta: "Guiada, com o produto real e dados de exemplo — sem compromisso.",
  },
];

function Captura({ rotulo }: { rotulo: string }) {
  return (
    <div
      className="flex aspect-[16/11] w-full items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center text-sm font-semibold"
      style={{ background: "var(--syntaks-soft)", borderColor: "#C7D4EA", color: "var(--syntaks-gray)" }}
    >
      [ captura real — {rotulo} ]
    </div>
  );
}

function CapturaReal({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border shadow-lg shadow-slate-200/60">
      {/* eslint-disable-next-line @next/next/no-img-element -- captura estática de public/, exibida em tamanho fixo de layout */}
      <img src={src} alt={alt} className="block w-full" />
    </div>
  );
}

function CardFlutuante({
  className,
  titulo,
  children,
}: {
  className?: string;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "absolute w-52 rounded-xl border bg-white p-4 shadow-xl shadow-slate-300/40",
        className
      )}
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">{titulo}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export default function InstitucionalPage() {
  return (
    <div className="flex flex-col" style={{ color: "var(--syntaks-navy)" }}>
      <Header />

      {/* Hero */}
      <section style={{ background: `linear-gradient(180deg, var(--syntaks-soft) 0%, #fff 100%)` }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-14 px-6 py-20">
          <div className="flex min-w-80 flex-1 flex-col gap-5">
            <span
              className="inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
              style={{ color: "var(--syntaks-blue)", borderColor: "#E3EAF7" }}
            >
              Software de gestão imobiliária
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
              Sua imobiliária mais organizada. Seu negócio pronto para crescer.
            </h1>
            <p className="max-w-xl text-lg text-slate-600">
              Gerencie imóveis, clientes e negociações em uma plataforma moderna, com site
              imobiliário integrado e gerador de divulgação a partir de fotos reais.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link href="/#demo" className={cn(buttonVariants({ size: "lg" }))}>
                Agendar demonstração
              </Link>
              <Link href="/#funcionalidades" className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>
                Conhecer funcionalidades
              </Link>
            </div>
          </div>
          <div className="relative min-w-80 flex-1 pb-8 pr-6 pt-4">
            <CapturaReal src="/screenshots/institucional/dashboard.png" alt="Central de Trabalho do Syntaks Imóveis, com Primeiros Passos e Agenda" />
            <CardFlutuante titulo="Pipeline" className="-bottom-6 -left-6 hidden sm:block">
              <p className="text-2xl font-extrabold">6</p>
              <p className="text-xs text-slate-500">negociações em andamento</p>
            </CardFlutuante>
            <CardFlutuante titulo="Portfólio" className="-right-6 -top-6 hidden sm:block">
              <p className="text-2xl font-extrabold">12</p>
              <p className="text-xs text-slate-500">imóveis cadastrados</p>
            </CardFlutuante>
          </div>
        </div>
      </section>

      {/* Problema */}
      <section className="py-18">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>
              O problema
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight">
              Planilha, WhatsApp e caderno não escalam com o seu negócio
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PROBLEMAS.map(({ titulo, texto }) => (
              <Card key={titulo}>
                <CardContent>
                  <p className="font-bold">{titulo}</p>
                  <p className="mt-2 text-sm text-slate-600">{texto}</p>
                </CardContent>
              </Card>
            ))}
            <Card style={{ background: "var(--syntaks-soft)", borderColor: "#E3EAF7" }}>
              <CardContent>
                <p className="font-bold" style={{ color: "var(--syntaks-blue)" }}>A solução</p>
                <p className="mt-2 text-sm text-slate-700">
                  Um sistema único: imóvel → cliente → negociação → fechamento → comissão →
                  divulgação, tudo no mesmo lugar.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Funcionalidades (editorial alternado) */}
      <section id="funcionalidades" className="scroll-mt-19 bg-slate-50 py-18">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>
              A plataforma
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight">
              Tudo que a gestão comercial da sua imobiliária precisa
            </h2>
          </div>
          <div className="flex flex-col gap-16">
            {FUNCIONALIDADES.map(({ Icone, titulo, texto, imagem }, i) => (
              <div
                key={titulo}
                className={`flex flex-wrap items-center gap-12 ${i % 2 === 1 ? "sm:flex-row-reverse" : ""}`}
              >
                <div className="min-w-80 flex-1">
                  {imagem ? <CapturaReal src={imagem} alt={titulo} /> : <Captura rotulo={titulo} />}
                </div>
                <div className="min-w-80 flex-1 space-y-3">
                  <Icone className="size-7" style={{ color: "var(--syntaks-blue)" }} aria-hidden />
                  <h3 className="text-xl font-extrabold tracking-tight">{titulo}</h3>
                  <p className="leading-relaxed text-slate-600">{texto}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Site imobiliário integrado */}
      <section id="site-imobiliario" className="scroll-mt-19 py-20 text-white" style={{ background: "var(--syntaks-navy)" }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-12 px-6">
          <div className="min-w-80 flex-1 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-300">Site imobiliário integrado</span>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Cada imobiliária com seu próprio site, sem contratar mais nada
            </h2>
            <p className="leading-relaxed text-slate-300">
              Logotipo e cores próprias, catálogo de imóveis, busca e filtros, página de
              detalhes e formulário de contato — tudo conectado direto na gestão
              administrativa. O interessado que preenche o formulário no site vira
              negociação no pipeline automaticamente.
            </p>
          </div>
          <div className="min-w-80 flex-1">
            <CapturaReal src="/screenshots/institucional/site-publico.png" alt="Site público de uma imobiliária cliente, com catálogo de imóveis" />
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-19 py-18">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>
              Como funciona
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight">Do primeiro acesso à operação rodando</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {COMO_FUNCIONA.map(({ titulo, texto }, i) => (
              <div key={titulo}>
                <div
                  className="mb-3.5 flex size-9 items-center justify-center rounded-lg text-sm font-extrabold text-white"
                  style={{ background: "var(--syntaks-blue)" }}
                >
                  {i + 1}
                </div>
                <p className="font-bold">{titulo}</p>
                <p className="mt-1.5 text-sm text-slate-600">{texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Diferenciais (ícones) */}
      <section className="bg-slate-50 py-18">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>
              Diferenciais
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight">Demonstráveis na hora, não só prometidos</h2>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {[
              { Icone: Users, titulo: "Responsável sempre identificado", texto: "Mesmo em equipes colaborativas, o sistema sabe de quem é cada compromisso e cada negociação." },
              { Icone: ShieldCheck, titulo: "Isolamento total entre imobiliárias", texto: "Arquitetura multi-tenant: uma imobiliária nunca vê dado de outra, mesmo rodando na mesma plataforma." },
              { Icone: Building2, titulo: "Catálogo único, venda e locação", texto: "Preço e informações tratados separadamente — nunca mostra preço de aluguel como se fosse de venda." },
              { Icone: CalendarClock, titulo: "Agenda vinculada à negociação real", texto: "Visita agendada com responsável identificado, mesmo em equipe colaborativa." },
            ].map(({ Icone, titulo, texto }) => (
              <Card key={titulo}>
                <CardContent className="flex gap-3.5">
                  <Icone className="size-5 shrink-0" style={{ color: "var(--syntaks-blue)" }} aria-hidden />
                  <div>
                    <p className="font-bold">{titulo}</p>
                    <p className="mt-1 text-sm text-slate-600">{texto}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Planos */}
      <section className="py-16" style={{ background: "var(--syntaks-soft)" }}>
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-6 text-center">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>Planos</span>
          <h2 className="text-2xl font-extrabold tracking-tight">Planos para cada tamanho de equipe</h2>
          <p className="max-w-lg text-slate-600">
            Da primeira imobiliária em fase de testes até equipes maiores — todos os planos
            incluem todas as funcionalidades, sem módulo bloqueado.
          </p>
          <Link href="/planos" className={cn(buttonVariants({ size: "lg" }))}>
            Ver planos e preços
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-19 py-18">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-14 px-6">
          <div className="min-w-70 flex-1">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--syntaks-blue)" }}>
              Perguntas frequentes
            </span>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight">Direto ao ponto</h2>
          </div>
          <div className="flex min-w-80 flex-[2] flex-col gap-5">
            {FAQ.map(({ pergunta, resposta }) => (
              <div key={pergunta}>
                <p className="font-bold">{pergunta}</p>
                <p className="mt-1 text-sm text-slate-600">{resposta}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demonstração (formulário) */}
      <section id="demo" className="scroll-mt-19 py-20">
        <div className="mx-auto flex max-w-4xl flex-wrap gap-14 px-6">
          <div className="min-w-70 flex-1 space-y-3">
            <h2 className="text-3xl font-extrabold tracking-tight">Pronto para transformar a gestão da sua imobiliária?</h2>
            <p className="text-slate-600">
              Preencha ao lado e combinamos uma demonstração guiada, com o produto real —
              sem compromisso.
            </p>
          </div>
          <div className="min-w-80 flex-1 rounded-2xl border p-6">
            <LeadForm renderizadoEm={agoraEmMs()} />
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
