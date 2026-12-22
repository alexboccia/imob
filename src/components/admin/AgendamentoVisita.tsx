"use client";

import { useActionState, useId, useState } from "react";
import {
  criarAgendamentoVisita,
  remarcarAgendamentoVisita,
  cancelarAgendamentoVisita,
  atualizarObservacaoAgendamentoVisita,
} from "@/app/app/agendamentos/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { formatarDataHoraNoFuso, paraDatetimeLocalNoFuso, rotuloFuso } from "@/lib/fuso-horario";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RegistrarResultadoVisita } from "@/components/admin/RegistrarResultadoVisita";

// Agenda de visitas (Fase H.2 do CRM) — componente único reutilizado tanto
// na ficha do cliente (InteresseImovelItem) quanto na ficha do imóvel
// ("Clientes interessados"), pra nunca duplicar o formulário/regra de
// exibição em dois lugares.
//
// scheduledAt trafega como string ISO (nunca Date) através da fronteira
// Server → Client Component — mais seguro que depender de serialização
// implícita de Date, que este projeto não usa em nenhum outro componente
// cliente (ver auditoria da H.2).

// notes (Fase H.6): observação operacional do AGENDAMENTO em si (ex:
// "cliente pediu para ver a área de lazer"), nunca confundir com
// Interaction.notes (histórico comercial, sempre null na conclusão —
// H.2, inalterado). Editável só enquanto a atividade é SCHEDULED — os 3
// callers deste componente (ficha do cliente, ficha do imóvel, agenda)
// só passam `atividadeAgendada` truthy quando existe uma visita
// SCHEDULED, então o formulário de observação abaixo nunca é alcançável
// pra uma visita já COMPLETED/CANCELLED por construção (não precisa de
// um segundo modo "somente leitura" aqui — ver AgendaItemCard.tsx pra
// como o histórico COMPLETED/CANCELLED exibe notes, fora deste
// componente).
type AtividadeAgendada = { id: string; scheduledAtISO: string; notes: string | null };

export function AgendamentoVisita({
  propertyInterestId,
  podeAgendar,
  atividadeAgendada,
  fuso,
}: {
  // Opcional: só é lido pelo branch de criação (CriarVisitaForm) abaixo.
  // Callers que só EXIBEM uma atividade já existente (ex: a Agenda, Fase
  // H.3 — nunca oferece "criar visita" solta) podem reutilizar este
  // componente sem esse dado, já que nesse caso `atividadeAgendada` nunca
  // é null e o branch de criação nunca é alcançado.
  propertyInterestId?: string;
  // Já considera: stage !== REJECTED, Property.status === AVAILABLE, e
  // ausência de visita SCHEDULED — calculado pelo caller (página), que já
  // tem os dados de PropertyInterest/Property carregados.
  podeAgendar: boolean;
  atividadeAgendada: AtividadeAgendada | null;
  // Fuso comercial da organização (Fase 18). <input type="datetime-local">
  // NÃO carrega fuso: o horário digitado passa a ser lido como horário de
  // parede DA ORGANIZAÇÃO — nunca do navegador de quem preenche, nunca do
  // processo. Um corretor viajando não desloca a agenda da imobiliária.
  fuso: string;
}) {
  if (atividadeAgendada) {
    return <VisitaAgendadaCard atividade={atividadeAgendada} fuso={fuso} />;
  }
  if (!podeAgendar || !propertyInterestId) return null;
  return <CriarVisitaForm propertyInterestId={propertyInterestId} fuso={fuso} />;
}

function CriarVisitaForm({
  propertyInterestId,
  fuso,
}: {
  propertyInterestId: string;
  fuso: string;
}) {
  const [aberto, setAberto] = useState(false);
  const acao = criarAgendamentoVisita.bind(null, propertyInterestId);
  const [estado, formAction, pendente] = useActionState(acao, ESTADO_INICIAL_ACAO);
  useActionToast(estado, "Visita agendada.");
  const dataId = useId();
  const notesId = useId();

  if (!aberto) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setAberto(true)}>
        Agendar visita
      </Button>
    );
  }

  return (
    <form action={formAction} className="space-y-2 border rounded-md p-3">
      <p className="text-xs font-medium">Agendar visita</p>
      <div className="space-y-1.5">
        <Label htmlFor={dataId} className="text-xs">
          Data e horário
        </Label>
        <Input id={dataId} name="scheduledAt" type="datetime-local" required />
        {/* Sem isto o campo é ambíguo: o navegador não mostra fuso
            nenhum e o horário digitado vale para a organização. */}
        <p className="text-xs text-muted-foreground">
          Horário no fuso da organização: {rotuloFuso(fuso)}
        </p>
        {estado.fieldErrors?.scheduledAt && (
          <p className="text-xs text-destructive">{estado.fieldErrors.scheduledAt[0]}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={notesId} className="text-xs">
          Observação (opcional)
        </Label>
        <Textarea id={notesId} name="notes" rows={2} />
      </div>
      {estado.message && !estado.success && (
        <p className="text-xs text-destructive">{estado.message}</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pendente}>
          {pendente ? "Agendando..." : "Agendar"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setAberto(false)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function VisitaAgendadaCard({
  atividade,
  fuso,
}: {
  atividade: AtividadeAgendada;
  fuso: string;
}) {
  const [remarcando, setRemarcando] = useState(false);
  // Ajuste de state durante a renderização (padrão recomendado pelo React
  // em vez de um useEffect+setState, que dispara o lint
  // react-hooks/set-state-in-effect): fecha o formulário de remarcação
  // assim que `scheduledAt` muda de fato no servidor — sem isso, o form
  // ficava aberto indefinidamente mostrando a data já salva
  // (revalidatePath atualiza `atividade`, mas nunca reseta um useState
  // local sozinho).
  const [scheduledAtVisto, setScheduledAtVisto] = useState(atividade.scheduledAtISO);
  if (atividade.scheduledAtISO !== scheduledAtVisto) {
    setScheduledAtVisto(atividade.scheduledAtISO);
    setRemarcando(false);
  }

  const remarcarAcao = remarcarAgendamentoVisita.bind(null, atividade.id);
  const [estadoRemarcar, formActionRemarcar, pendenteRemarcar] = useActionState(
    remarcarAcao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoRemarcar, "Visita remarcada.");

  const cancelarAcao = cancelarAgendamentoVisita.bind(null, atividade.id);
  const [estadoCancelar, formActionCancelar, pendenteCancelar] = useActionState(
    cancelarAcao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoCancelar, "Visita cancelada.");

  const observacaoAcao = atualizarObservacaoAgendamentoVisita.bind(null, atividade.id);
  const [estadoObservacao, formActionObservacao, pendenteObservacao] = useActionState(
    observacaoAcao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoObservacao, "Observação atualizada.");

  const dataId = useId();
  const notesId = useId();
  // Diferente do toast (que não diz QUAL visita falhou quando há
  // várias na mesma tela — este card é renderizado por interesse, em
  // listas com múltiplas negociações ao mesmo tempo): aqui a mensagem
  // fica ancorada no card certo. O erro do encerramento NÃO entra aqui:
  // desde a Fase 37 ele é exibido dentro do próprio diálogo de
  // resultado, ao lado do campo que o causou.
  const erro = [estadoRemarcar, estadoCancelar].find((e) => e.message && !e.success);

  return (
    <div className="border rounded-md p-3 space-y-2">
      <p className="text-xs font-medium">
        Próxima visita:{" "}
        <span className="font-normal">{formatarDataHoraNoFuso(atividade.scheduledAtISO, fuso)}</span>
      </p>

      {erro?.message && <p className="text-xs text-destructive">{erro.message}</p>}

      {/* Observação do agendamento (Fase H.6) — sempre editável aqui
          porque este componente só é montado com atividade SCHEDULED
          (ver AtividadeAgendada acima). `key` no textarea força
          remontagem quando o servidor confirma um novo valor
          (revalidatePath → atividade.notes muda), descartando qualquer
          edição não salva em favor do que está realmente persistido —
          mesmo racional do reset de `remarcando` acima, sem duplicar
          lógica de "valor visto" com useState. */}
      <form action={formActionObservacao} className="space-y-1.5 border-t pt-2">
        <Label htmlFor={notesId} className="text-xs">
          Observações da visita
        </Label>
        <Textarea
          key={atividade.notes ?? ""}
          id={notesId}
          name="notes"
          rows={2}
          maxLength={2000}
          defaultValue={atividade.notes ?? ""}
          placeholder="Ex: cliente pediu para conhecer a área de lazer."
        />
        {estadoObservacao.fieldErrors?.notes && (
          <p className="text-xs text-destructive">{estadoObservacao.fieldErrors.notes[0]}</p>
        )}
        {estadoObservacao.message && !estadoObservacao.success && (
          <p className="text-xs text-destructive">{estadoObservacao.message}</p>
        )}
        <Button type="submit" size="sm" variant="outline" disabled={pendenteObservacao}>
          {pendenteObservacao ? "Salvando..." : "Salvar observação"}
        </Button>
      </form>

      {remarcando ? (
        <form action={formActionRemarcar} className="space-y-2">
          <Label htmlFor={dataId} className="text-xs">
            Nova data e horário
          </Label>
          <Input
            id={dataId}
            name="scheduledAt"
            type="datetime-local"
            defaultValue={paraDatetimeLocalNoFuso(atividade.scheduledAtISO, fuso)}
            required
          />
          {/* Leitura no sentido inverso: o instante persistido volta ao
              formulário já convertido para o fuso da organização, para
              ninguém "corrigir" um horário que estava certo. */}
          <p className="text-xs text-muted-foreground">
            Horário no fuso da organização: {rotuloFuso(fuso)}
          </p>
          {estadoRemarcar.fieldErrors?.scheduledAt && (
            <p className="text-xs text-destructive">{estadoRemarcar.fieldErrors.scheduledAt[0]}</p>
          )}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pendenteRemarcar}>
              {pendenteRemarcar ? "Salvando..." : "Salvar nova data"}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setRemarcando(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setRemarcando(true)}>
            Remarcar
          </Button>
          <form action={formActionCancelar}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="text-destructive"
              disabled={pendenteCancelar}
            >
              {pendenteCancelar ? "Cancelando..." : "Cancelar visita"}
            </Button>
          </form>
          {/* Fase 37 — encerrar a visita passou a exigir dizer o que
              aconteceu. O botão de um clique virou um diálogo, e isso
              vale para as TRÊS superfícies de uma vez (Agenda, ficha do
              cliente e ficha do imóvel), porque as três reaproveitam
              este mesmo componente. */}
          <RegistrarResultadoVisita atividadeId={atividade.id} />
        </div>
      )}
    </div>
  );
}
