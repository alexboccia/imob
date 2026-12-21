import { CalendarClock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CATALOGOS } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { interpretarPaginacao, interpretarFiltros, normalizarBusca } from "@/lib/pagination";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { CartaoEstatistica, GradeEstatisticas } from "@/components/admin/ui/CartaoEstatistica";
import { DataTable } from "@/components/admin/data-table/DataTable";
import { FiltroDropdown } from "@/components/admin/data-table/FiltroDropdown";
import { STATUS_VALIDACAO_LABEL } from "@/lib/validacao-imovel/rotulos";
import { buscarFusoOrganizacao } from "@/lib/fuso-organizacao";
import { formatarDataNoFuso } from "@/lib/fuso-horario";
import { PeriodoFiltro } from "./PeriodoFiltro";
import { validacaoImoveisColumns, type ValidacaoImovelRow } from "./columns";

type SearchParams = {
  page?: string;
  pageSize?: string;
  search?: string;
  filters?: string;
  de?: string;
  ate?: string;
};

const STATUS_VALIDOS = new Set(Object.keys(STATUS_VALIDACAO_LABEL));

export default async function ValidacaoImoveisPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const organizationId = await requireOrganizationId();

  // Mesmo gate de "Características"/comissão padrão: é uma decisão
  // gerencial (aprovar muda o cadastro público do imóvel), não uma
  // leitura qualquer — PAPEIS_GESTAO_CATALOGOS (OWNER/ADMIN/MANAGER).
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CATALOGOS)) {
    return (
      <div className="max-w-lg">
        <h1 className="min-w-0 break-words text-2xl font-semibold">Validação de imóveis</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas gestores podem revisar as respostas dos proprietários.
        </p>
      </div>
    );
  }

  const params = await searchParams;
  const { page, pageSize, skip, take } = interpretarPaginacao(params);
  const busca = normalizarBusca(params.search);
  const filtros = interpretarFiltros(params.filters, [
    "status",
    "ownerId",
    "responsibleMemberId",
  ] as const);
  const statusFiltro = filtros.status && STATUS_VALIDOS.has(filtros.status) ? filtros.status : undefined;

  const codigoBuscado = busca && /^\d+$/.test(busca) ? Number(busca) : undefined;

  const where = await withOrganization(organizationId, async () => {
    const base: Record<string, unknown> = { organizationId };
    if (statusFiltro) base.status = statusFiltro;
    if (filtros.responsibleMemberId) base.responsibleMemberId = filtros.responsibleMemberId;
    if (filtros.ownerId) base.batch = { ownerId: filtros.ownerId };
    if (params.de || params.ate) {
      base.createdAt = {
        ...(params.de ? { gte: new Date(params.de) } : {}),
        ...(params.ate ? { lte: new Date(`${params.ate}T23:59:59`) } : {}),
      };
    }
    if (codigoBuscado !== undefined) {
      base.property = { code: codigoBuscado };
    }
    return base;
  });

  const fuso = await buscarFusoOrganizacao(organizationId);

  const [
    requests,
    totalCount,
    aguardandoProprietario,
    aguardandoAnalise,
    confirmados,
    atualizados,
    semRespostaOuExpirados,
    membros,
    proprietarios,
  ] = await withOrganization(organizationId, () =>
    Promise.all([
      prisma.propertyValidationRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          property: { select: { id: true, code: true, title: true } },
          responsibleMember: { select: { user: { select: { name: true } } } },
          batch: { select: { owner: { select: { name: true } } } },
        },
      }),
      prisma.propertyValidationRequest.count({ where }),
      prisma.propertyValidationRequest.count({
        where: { organizationId, status: "AGUARDANDO_PROPRIETARIO" },
      }),
      prisma.propertyValidationRequest.count({
        where: { organizationId, status: "AGUARDANDO_ANALISE" },
      }),
      prisma.propertyValidationRequest.count({ where: { organizationId, status: "CONFIRMADO" } }),
      prisma.propertyValidationRequest.count({ where: { organizationId, status: "ATUALIZADO" } }),
      prisma.propertyValidationRequest.count({
        where: { organizationId, status: { in: ["EXPIRADO", "FALHA_ENVIO"] } },
      }),
      prisma.organizationMember.findMany({
        where: { organizationId },
        select: { id: true, user: { select: { name: true } } },
        orderBy: { user: { name: "asc" } },
      }),
      prisma.person.findMany({
        where: { organizationId, propertyValidationBatches: { some: {} } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ])
  );

  const linhas: ValidacaoImovelRow[] = requests.map((r) => ({
    id: r.id,
    propertyId: r.property.id,
    codigoImovel: r.property.code,
    imovelTitulo: r.property.title,
    proprietarioNome: r.batch.owner.name,
    responsavelNome: r.responsibleMember?.user.name ?? null,
    // Fase 145 (hidratação) — formatado AQUI, no servidor, com o fuso
    // explícito da organização, nunca `new Date(...).toLocaleDateString()`
    // sem timeZone dentro do cell renderer: o runtime do servidor e o do
    // navegador podem ter fusos padrão diferentes, e uma data perto da
    // meia-noite muda de dia conforme o fuso — produzindo um texto
    // diferente entre SSR e hidratação (erro #418 do React, reproduzido
    // de verdade em produção com dados reais desta fase). Mesmo
    // comentário já existe em fuso-horario.ts, só não tinha sido seguido
    // aqui ainda.
    createdAt: formatarDataNoFuso(r.createdAt, fuso),
    updatedAt: formatarDataNoFuso(r.updatedAt, fuso),
    status: r.status,
  }));

  return (
    <div className="space-y-5">
      <CabecalhoSecao
        icone={CalendarClock}
        titulo="Validação de imóveis"
        descricao="Acompanhe e revise as respostas dos proprietários sobre seus imóveis."
      />

      <GradeEstatisticas>
        <CartaoEstatistica
          icone={CalendarClock}
          tom="info"
          rotulo="Aguardando proprietário"
          valor={aguardandoProprietario}
        />
        <CartaoEstatistica
          icone={CalendarClock}
          tom="atencao"
          rotulo="Aguardando análise"
          valor={aguardandoAnalise}
        />
        <CartaoEstatistica icone={CalendarClock} tom="positivo" rotulo="Confirmados" valor={confirmados} />
        <CartaoEstatistica icone={CalendarClock} tom="positivo" rotulo="Atualizados" valor={atualizados} />
        <CartaoEstatistica
          icone={CalendarClock}
          tom="negativo"
          rotulo="Sem resposta ou expirados"
          valor={semRespostaOuExpirados}
        />
      </GradeEstatisticas>

      <div className="flex flex-wrap items-center gap-2">
        <PeriodoFiltro />
        <FiltroDropdown
          chave="status"
          label="Status"
          opcoes={Object.entries(STATUS_VALIDACAO_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <FiltroDropdown
          chave="ownerId"
          label="Proprietário"
          opcoes={proprietarios.map((p) => ({ value: p.id, label: p.name }))}
        />
        <FiltroDropdown
          chave="responsibleMemberId"
          label="Corretor responsável"
          opcoes={membros.map((m) => ({ value: m.id, label: m.user.name }))}
        />
      </div>

      <DataTable
        columns={validacaoImoveisColumns}
        data={linhas}
        totalCount={totalCount}
        page={page}
        pageSize={pageSize}
        searchPlaceholder="Buscar por código do imóvel..."
        emptyMessage="Nenhuma solicitação de validação ainda."
      />
    </div>
  );
}
