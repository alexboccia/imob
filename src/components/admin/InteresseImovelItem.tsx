"use client";

import { useActionState, useId } from "react";
import Link from "next/link";
import {
  atualizarEstagioInteresse,
  alternarFavoritoInteresse,
  removerInteresse,
} from "@/app/app/clientes/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { formatarPreco } from "@/lib/format";
import { obterProximaAcaoComercial } from "@/lib/proxima-acao-comercial";
import { AgendamentoVisita } from "@/components/admin/AgendamentoVisita";
import { CriarFollowUp, FollowUpAgendadoCard } from "@/components/admin/FollowUpComercial";
import { FechamentoInteresse } from "@/components/admin/FechamentoInteresse";
import { ResponsavelNegociacao } from "@/components/admin/ResponsavelNegociacao";
import { DivisaoComissao } from "@/components/admin/DivisaoComissao";
import { NegociacaoValores } from "@/components/admin/NegociacaoValores";
import { precoPedido, type PropostaRegistrada } from "@/lib/proposta-negociacao";
import type {
  LostReason,
  PropertyPurpose,
  ScheduledActivityStatus,
  VisitOutcome,
} from "@/generated/prisma/client";
import { rotuloResultadoRegistrado } from "@/lib/resultado-visita";
import { rotuloSelecionado } from "@/lib/select-rotulo";
import { formatarDataHoraNoFuso as formatarDataVisita } from "@/lib/fuso-horario";
import type { ParticipanteExibicao } from "@/lib/participacao-comissao";
import type { PagamentoExibicao } from "@/lib/pagamento-comissao";
import type { AtorTransicao } from "@/lib/ator-transicao";
import type { OpcaoResponsavel, ResponsavelNegociacao as Responsavel } from "@/lib/responsavel-negociacao";
import {
  ESTAGIOS_INTERESSE,
  ESTAGIO_INTERESSE_LABEL,
  estagioInteresseEncerrado,
} from "@/lib/property-interest-schema";
import type { PropertyInterestStage, PropertyStatus } from "@/generated/prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function InteresseImovelItem({
  interesse,
  membros,
  podeLiquidar,
  fuso,
  pessoa,
}: {
  // Fuso comercial da organização (Fase 18) — carregado UMA vez pela
  // página e repassado, igual a `membros`. Nunca uma consulta por item.
  fuso: string;
  // Fase 13 — registrar/cancelar pagamento exige papel gerencial. O
  // servidor recusa de qualquer forma; isto é a tela não oferecer o que
  // não é permitido.
  podeLiquidar: boolean;
  // Fase 11 — membros ativos, carregados UMA vez pela página e passados
  // a cada item. Nunca uma query por card.
  membros: OpcaoResponsavel[];
  // Fase 80 — presente SÓ quando este card é renderizado a partir da
  // FICHA DO IMÓVEL ("Clientes interessados"): ali a página já é sobre
  // ESTE imóvel (repetido em cada card seria ruído), e quem varia por
  // linha é o CLIENTE, não o imóvel. Ausente (undefined) na ficha do
  // cliente, onde é o inverso — mesmo componente, cabeçalho que se
  // adapta a QUEM já está fixo no contexto da página que o usa. Elimina
  // a duplicação de regras que existia entre este arquivo e a ficha do
  // imóvel (ex.: `estagioInteresseEncerrado` bloqueando novo agendamento
  // era reimplementada nos dois lugares).
  pessoa?: { id: string; name: string };
  interesse: {
    id: string;
    stage: PropertyInterestStage;
    // Fase 33 — histórico de valores, da mais recente para a mais antiga.
    propostas: PropostaRegistrada[];
    lostReason: LostReason | null;
    favorited: boolean;
    notes: string | null;
    // Fase 92 — quando a negociação nasceu. Sempre presente (não-nullable
    // no schema): mesmo instante gravado como changedAt da entrada
    // inicial de PropertyInterestStageHistory (previousStage: null,
    // newStage: INTERESTED), mas lido direto do campo escalar — zero
    // join novo, o dado já vinha incluso por `include` em ambas as
    // fichas. Responde "quando foi criada?", a única pergunta do domínio
    // de evolução da negociação que hoje não tinha resposta em lugar
    // nenhum da tela (achado da Fase 92).
    createdAtISO: string;
    // Igual a scheduledAt: string ISO ou null, nunca Date (Fase P.3) — só
    // preenchido depois de marcarInteresseComoGanho/Perdido.
    closedAtISO: string | null;
    // Fase 9 — valor negociado do fechamento; null = não registrado.
    closedValue: number | null;
    commissionValue: number | null;
    // Fase 16 — `number | null`, nunca `unknown`: era o `unknown` que
    // deixava um Prisma Decimal cru atravessar a fronteira sem erro de
    // tipo. Agora passar Decimal aqui não compila.
    property: {
      id: string;
      title: string;
      // Fase 33 — a finalidade decide QUAL preço é o "pedido": venda lê
      // price, aluguel lê rentPrice.
      purpose: string;
      price: number | null;
      rentPrice: number | null;
      status: PropertyStatus;
    };
    // Visita SCHEDULED mais próxima deste relacionamento, se houver — já
    // vem pronta da query da página (batch, sem N+1 por card). scheduledAt
    // trafega como string ISO, nunca Date (ver AgendamentoVisita.tsx).
    proximaVisita: { id: string; scheduledAtISO: string; notes: string | null } | null;
    /**
     * Fase 37 — as visitas desta negociação que já foram encerradas, com
     * o que cada uma produziu. Mais recente primeiro. Lista, e não um
     * "último resultado": a segunda visita de um imóvel não apaga o que
     * aconteceu na primeira.
     */
    visitasEncerradas: {
      id: string;
      scheduledAtISO: string;
      status: ScheduledActivityStatus;
      visitOutcome: VisitOutcome | null;
      outcomeNotes: string | null;
    }[];
    // Fase 19 — follow-up SCHEDULED mais próximo desta negociação, se
    // houver. Dimensão SEPARADA de proximaVisita: as duas coexistem, e
    // uma negociação pode ter visita e follow-up marcados ao mesmo
    // tempo. Também vem pronto da query da página (batch, sem N+1).
    proximoFollowUp: { id: string; assunto: string; scheduledAtISO: string; notes: string | null } | null;
    // Fase 11 — null = "Sem responsável" (negociação anterior a esta
    // fase, sem backfill, ou deixada sem dono de propósito).
    responsavel: Responsavel | null;
    // Fase 12 — divisão da comissão. Lista vazia = nada distribuído;
    // nunca significa "o responsável ficou com tudo".
    participantes: ParticipanteExibicao[];
    // Fase 13 — ledger de pagamentos por participante (id -> lista).
    // Lista vazia = nada pago; atribuir nunca implica pagar.
    pagamentosPorParticipante: Record<string, PagamentoExibicao[]>;
    // Fase 14 — quem executou o fechamento. null = não registrado.
    atorFechamento: AtorTransicao | null;
  };
}) {
  const proximaAcao = obterProximaAcaoComercial(interesse.stage, interesse.property.status);
  // Agendar visita continua permitido pra VISITED/PROPOSAL (múltiplas
  // visitas foram aprovadas estruturalmente na H.1 — ver AGENTS.md da
  // H.2, decisão #8) mesmo que a "próxima ação" da Fase G já tenha
  // avançado pra outro texto; só relacionamento ENCERRADO (REJECTED ou
  // WON, Fase P.2) bloqueia — mesma regra do backend em
  // agendamentos/actions.ts, replicada aqui só pra UX (o botão nem
  // aparece), nunca como única defesa.
  const podeAgendarVisita =
    !estagioInteresseEncerrado(interesse.stage) && interesse.property.status === "AVAILABLE";
  const atualizarAcao = atualizarEstagioInteresse.bind(null, interesse.id);
  const [estadoEstagio, formActionEstagio, pendenteEstagio] = useActionState(
    atualizarAcao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoEstagio, "Estágio atualizado.");

  const favoritarAcao = alternarFavoritoInteresse.bind(null, interesse.id);
  const [, formActionFavorito, pendenteFavorito] = useActionState(
    favoritarAcao,
    ESTADO_INICIAL_ACAO
  );

  const removerAcao = removerInteresse.bind(null, interesse.id);
  const [estadoRemover, formActionRemover, pendenteRemover] = useActionState(
    removerAcao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoRemover, "Relacionamento removido.");

  const stageId = useId();
  const notesId = useId();

  return (
    <Card>
      <CardContent className="text-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {pessoa ? (
              <Link
                href={`/app/clientes/${pessoa.id}`}
                className="min-w-0 break-words font-medium text-primary underline-offset-4 hover:underline"
              >
                {pessoa.name}
              </Link>
            ) : (
              <>
                <p className="font-medium">{interesse.property.title}</p>
                <p className="text-muted-foreground">
                  {formatarPreco(interesse.property.price ?? interesse.property.rentPrice)}
                </p>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {ESTAGIO_INTERESSE_LABEL[interesse.stage] ?? interesse.stage}
            </Badge>
            <form action={formActionFavorito}>
              <Button type="submit" variant="ghost" size="sm" disabled={pendenteFavorito}>
                {interesse.favorited ? "★ Favoritado" : "☆ Favoritar"}
              </Button>
            </form>
          </div>
        </div>

        {/* Fase 92 — a única pergunta de evolução da negociação que não
            tinha resposta em lugar nenhum da tela. Uma linha factual,
            não uma timeline: o resto da evolução (visita agendada,
            visita concluída, proposta, fechamento) já aparece nas
            seções abaixo, cada uma com sua própria data — repetir tudo
            aqui como uma segunda lista seria a mesma informação duas
            vezes, nunca a mesma pergunta duas vezes. */}
        <p className="text-xs text-muted-foreground">
          Criada em {formatarDataVisita(interesse.createdAtISO, fuso)}
        </p>

        <p className="text-xs text-muted-foreground">
          Próxima ação:{" "}
          <span className={proximaAcao.ativa ? "font-medium text-foreground" : ""}>
            {proximaAcao.label}
          </span>
        </p>

        <AgendamentoVisita
          fuso={fuso}
          propertyInterestId={interesse.id}
          podeAgendar={podeAgendarVisita}
          atividadeAgendada={interesse.proximaVisita}
        />

        {/* Fase 19 — follow-up comercial. Fica DENTRO da negociação, que
            é o que define de quem ele é (responsibleMemberId). Mesma
            regra do backend replicada aqui só para UX: negociação
            encerrada não recebe compromisso novo. */}
        {interesse.proximoFollowUp ? (
          <FollowUpAgendadoCard fuso={fuso} followUp={interesse.proximoFollowUp} />
        ) : (
          podeAgendarVisita && <CriarFollowUp fuso={fuso} propertyInterestId={interesse.id} />
        )}

        {/* Form genérico de stage/notes só existe pra stage ABERTO — uma
            vez encerrado (WON/REJECTED, Fase P.2/P.3), o Select não tem
            mais opção correspondente ao valor atual (ver
            ESTAGIOS_INTERESSE, que agora exclui os dois terminais), então
            renderizar o form aqui quebraria o defaultValue. Fechamento
            passa a ser só leitura via FechamentoInteresse abaixo. */}
        {!estagioInteresseEncerrado(interesse.stage) && (
          <form action={formActionEstagio} className="flex flex-wrap items-center gap-2">
            <Label htmlFor={stageId} className="sr-only">
              Estágio
            </Label>
            {/* key={interesse.stage}: força o React a remontar o Select
                quando o stage muda por uma via diferente deste próprio form
                (ex: AgendamentoVisita avançando INTERESTED → VISIT_SCHEDULED
                automaticamente na H.2) — sem isso, o defaultValue de um
                componente uncontrolled não se atualiza sozinho, e o
                corretor poderia clicar "Salvar" e regredir o stage sem
                perceber, mesmo sem tocar no dropdown. */}
            <Select key={interesse.stage} name="stage" defaultValue={interesse.stage}>
              <SelectTrigger id={stageId} className="w-[180px]">
                {/* Fase 105 — achado real (só visível numa captura de
                    tela, nenhum teste de DOM pegou): `Select.Value` sem
                    `children` mostra o VALOR CRU da opção ("INTERESTED"),
                    não o rótulo do SelectItem correspondente — mesmo bug
                    já documentado e corrigido em src/lib/select-rotulo.ts
                    para dois seletores públicos (Home/Tipo,
                    /imoveis/Ordenar), que não cobriu este Select
                    descontrolado (defaultValue, não value+onValueChange) —
                    a mesma correção se aplica aqui. */}
                <SelectValue>
                  {(valor) => rotuloSelecionado(valor, ESTAGIO_INTERESSE_LABEL, "Estágio")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {ESTAGIOS_INTERESSE.map((valor) => (
                  <SelectItem key={valor} value={valor}>
                    {ESTAGIO_INTERESSE_LABEL[valor]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label htmlFor={notesId} className="sr-only">
              Observações
            </Label>
            <Textarea
              id={notesId}
              name="notes"
              defaultValue={interesse.notes ?? ""}
              placeholder="Observações"
              className="flex-1 min-w-[160px]"
              rows={1}
            />
            <Button type="submit" variant="outline" size="sm" disabled={pendenteEstagio}>
              {pendenteEstagio ? "Salvando..." : "Salvar"}
            </Button>
            {estadoEstagio.message && !estadoEstagio.success && (
              <p className="text-xs text-destructive w-full">{estadoEstagio.message}</p>
            )}
          </form>
        )}

        {/* Fase 33 — a negociação de valores vem ANTES do responsável e
            da comissão na ordem de leitura: é o estado comercial atual do
            negócio, e é a primeira coisa que o corretor procura ao abrir
            uma negociação em andamento. */}
        {/* Fase 37 — O QUE JÁ ACONTECEU nas visitas desta negociação.
            Fica acima das propostas e do agendamento porque é o histórico
            que explica como o negócio chegou até aqui. Cada visita
            mantém o seu resultado; nada é achatado. */}
        {interesse.visitasEncerradas.length > 0 && (
          <div className="min-w-0 border-t pt-4">
            <p className="text-sm font-medium">Visitas realizadas</p>
            <ul className="mt-2 space-y-2 text-sm">
              {interesse.visitasEncerradas.map((visita) => {
                const resultado = rotuloResultadoRegistrado(visita.status, visita.visitOutcome);
                return (
                  <li key={visita.id} className="min-w-0 border-b pb-2 last:border-b-0 last:pb-0">
                    <p className="min-w-0 break-words text-xs text-muted-foreground">
                      {formatarDataVisita(visita.scheduledAtISO, fuso)}
                      {resultado && (
                        <>
                          {" · "}
                          <span className="font-medium text-foreground">{resultado}</span>
                        </>
                      )}
                    </p>
                    {visita.outcomeNotes && (
                      <p className="mt-0.5 min-w-0 break-words text-sm">{visita.outcomeNotes}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <NegociacaoValores
          interesseId={interesse.id}
          propostas={interesse.propostas}
          precoPedido={precoPedido(interesse.property)}
          encerrada={estagioInteresseEncerrado(interesse.stage)}
          fuso={fuso}
        />

        <ResponsavelNegociacao
          interesseId={interesse.id}
          responsavel={interesse.responsavel}
          membros={membros}
          encerrada={estagioInteresseEncerrado(interesse.stage)}
        />

        {/* Fase 12 — depois do fechamento na ordem de leitura: primeiro
            quanto o negócio valeu e qual foi a comissão, depois como ela
            foi dividida. */}
        <DivisaoComissao
          fuso={fuso}
          interesseId={interesse.id}
          commissionValue={interesse.commissionValue}
          responsavel={interesse.responsavel}
          participantes={interesse.participantes}
          pagamentosPorParticipante={interesse.pagamentosPorParticipante}
          membros={membros}
          podeLiquidar={podeLiquidar}
        />

        <FechamentoInteresse
            fuso={fuso}
          interesseId={interesse.id}
          stage={interesse.stage}
          closedAtISO={interesse.closedAtISO}
          closedValue={interesse.closedValue}
          purpose={interesse.property.purpose as PropertyPurpose}
          propertyStatus={interesse.property.status}
          lostReason={interesse.lostReason}
          // Fase 33 — quando o negócio ainda não foi fechado, o diálogo
          // já abre com a ÚLTIMA proposta: é o valor que está na mesa, e
          // redigitá-lo era pedir ao corretor um número que o syntaks
          // acabou de registrar. Continua totalmente editável, e não
          // sobrepõe um valor de fechamento já existente.
          valorSugerido={interesse.closedValue ?? interesse.propostas[0]?.valor ?? null}
          commissionValue={interesse.commissionValue}
          atorFechamento={interesse.atorFechamento}
          imovelTitulo={interesse.property.title}
        />

        <div className="flex items-center justify-between">
          {/* Fase 80 — omitido quando `pessoa` está presente: nesse
              contexto (ficha do imóvel) o link apontaria pra própria
              página que já está aberta, um self-link sem utilidade. */}
          {pessoa ? (
            <span />
          ) : (
            <Link
              href={`/app/imoveis/${interesse.property.id}`}
              className="text-sm text-blue-600 hover:underline"
            >
              Ver imóvel
            </Link>
          )}
          {/* Fase 132 — mesma regra das demais escritas nesta negociação
              (Select de estágio acima, AgendamentoVisita, CriarFollowUp):
              negociação encerrada (WON/REJECTED) não oferece mais o
              botão. "Remover" é um DELETE físico — diferente daquelas,
              que apenas param de oferecer uma ação — e sem esta guarda
              apagava por CASCADE o histórico de estágio, as propostas e
              o registro financeiro (participantes/pagamentos) de um
              negócio já fechado, possivelmente já pago. O backend
              (removerInteresse) é a defesa real; isto é só para não
              oferecer um botão que o servidor vai recusar.
          */}
          {!estagioInteresseEncerrado(interesse.stage) && (
            <form action={formActionRemover} className="flex flex-col items-end gap-1">
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="text-destructive"
                disabled={pendenteRemover}
              >
                Remover
              </Button>
              {estadoRemover.message && !estadoRemover.success && (
                <p className="text-xs text-destructive">{estadoRemover.message}</p>
              )}
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
