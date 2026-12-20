"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Mail, Phone, MessageCircle, CircleCheck, UserRound } from "lucide-react";
import { ESTADO_INICIAL_ACAO, type ActionState } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { normalizarTexto } from "@/lib/texto";
import { iniciaisDoNome } from "@/lib/iniciais";
import { linkWhatsApp } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { EstadoVazio } from "@/components/admin/ui/EstadoVazio";
import {
  Combobox,
  ComboboxInputGroup,
  ComboboxInput,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxList,
  ComboboxItem,
} from "@/components/ui/combobox";
import { SolicitarValidacaoButton } from "@/components/admin/SolicitarValidacaoButton";

// Fase 145.1 — "seção Proprietário" da ficha do imóvel. Corrige o
// bloqueador real encontrado na homologação em produção da Fase 145:
// Property.ownerId nunca tinha uma tela que o preenchesse.
//
// Mesmo padrão de Combobox já usado em RelacionarImovelForm.tsx (lista
// pré-carregada, filtro local — nenhuma busca por tecla no servidor,
// dataset pequeno por organização), só na direção OPOSTA: aqui é a
// ficha do IMÓVEL escolhendo uma PESSOA, lá era a ficha da pessoa
// escolhendo um imóvel.

type PessoaDisponivel = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

type ItemPessoa = { value: string; label: string };

function filtroPessoa(item: ItemPessoa, query: string): boolean {
  return normalizarTexto(item.label).includes(normalizarTexto(query));
}

function rotuloPessoa(pessoa: PessoaDisponivel): string {
  const contato = pessoa.email ?? pessoa.phone;
  return contato ? `${pessoa.name} — ${contato}` : pessoa.name;
}

function FormularioVincular({
  pessoasDisponiveis,
  acaoVincular,
  aoCancelar,
  temProprietario,
}: {
  pessoasDisponiveis: PessoaDisponivel[];
  acaoVincular: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  aoCancelar?: () => void;
  temProprietario: boolean;
}) {
  const [estado, formAction, pendente] = useActionState(acaoVincular, ESTADO_INICIAL_ACAO);
  useActionToast(estado, "Proprietário vinculado.");

  const itens: ItemPessoa[] = pessoasDisponiveis.map((pessoa) => ({
    value: pessoa.id,
    label: rotuloPessoa(pessoa),
  }));

  if (pessoasDisponiveis.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma pessoa cadastrada ainda.{" "}
        <Link href="/app/clientes" className="font-medium underline underline-offset-2">
          Cadastre um cliente
        </Link>{" "}
        (papel &quot;Proprietário&quot;, se já souber) para poder vinculá-la aqui.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-col flex-wrap gap-2 sm:flex-row sm:items-end">
      {estado.message && !estado.success && (
        <Alert variant="destructive" className="sm:order-3 sm:basis-full">
          <AlertDescription>{estado.message}</AlertDescription>
        </Alert>
      )}
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor="proprietario-busca">Pessoa</Label>
        <Combobox items={itens} filter={filtroPessoa} autoHighlight name="personId">
          <ComboboxInputGroup className="h-9">
            <ComboboxInput
              id="proprietario-busca"
              placeholder="Buscar por nome, e-mail ou telefone..."
              className="pr-8 text-sm"
            />
            <div className="absolute right-1 flex items-center">
              <ComboboxClear aria-label="Limpar pessoa" />
            </div>
          </ComboboxInputGroup>
          <ComboboxContent>
            <ComboboxEmpty>Nenhuma pessoa encontrada.</ComboboxEmpty>
            <ComboboxList>
              {(item: ItemPessoa) => (
                <ComboboxItem key={item.value} value={item}>
                  {item.label}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="submit" disabled={pendente}>
          {pendente ? "Salvando..." : temProprietario ? "Salvar troca" : "Vincular proprietário"}
        </Button>
        {aoCancelar && (
          <Button type="button" variant="outline" onClick={aoCancelar}>
            Cancelar
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground sm:basis-full">
        Não encontrou?{" "}
        <Link href="/app/clientes" className="font-medium underline underline-offset-2">
          Cadastre um novo cliente
        </Link>{" "}
        (papel &quot;Proprietário&quot;) e volte aqui para vinculá-lo.
      </p>
    </form>
  );
}

function BotaoDesvincular({
  acaoDesvincular,
}: {
  acaoDesvincular: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [estado, formAction, pendente] = useActionState(acaoDesvincular, ESTADO_INICIAL_ACAO);
  useActionToast(estado, "Vínculo removido.");

  return (
    <form action={formAction}>
      <Button type="submit" variant="outline" size="sm" disabled={pendente}>
        {pendente ? "Removendo..." : "Remover vínculo"}
      </Button>
    </form>
  );
}

export function ProprietarioImovelCard({
  proprietario,
  ultimaValidacaoConcluidaEm,
  pessoasDisponiveis,
  acaoVincular,
  acaoDesvincular,
  acaoSolicitarValidacao,
  imovelArquivado,
}: {
  proprietario: PessoaDisponivel | null;
  /** Já formatada (dd/mm/aaaa) — a página resolve o fuso, não o componente. */
  ultimaValidacaoConcluidaEm: string | null;
  pessoasDisponiveis: PessoaDisponivel[];
  acaoVincular: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  acaoDesvincular: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  acaoSolicitarValidacao: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
  imovelArquivado: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const urlWhatsApp = proprietario ? linkWhatsApp(proprietario.phone) : null;

  if (!proprietario || editando) {
    return (
      <Card className="min-w-0">
        <CardContent className="min-w-0 space-y-4">
          {!proprietario && !editando ? (
            <EstadoVazio icone={UserRound} titulo="Nenhum proprietário vinculado a este imóvel." />
          ) : null}
          <FormularioVincular
            pessoasDisponiveis={pessoasDisponiveis}
            acaoVincular={acaoVincular}
            aoCancelar={editando ? () => setEditando(false) : undefined}
            temProprietario={Boolean(proprietario)}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="min-w-0">
      <CardContent className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 gap-3">
            <Avatar className="size-11 shrink-0 bg-blue-100 text-sm text-blue-700">
              <AvatarFallback className="bg-blue-100 text-sm text-blue-700">
                {iniciaisDoNome(proprietario.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1">
              <p className="min-w-0 truncate font-semibold">{proprietario.name}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {proprietario.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="size-3.5" aria-hidden />
                    {proprietario.email}
                  </span>
                )}
                {proprietario.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5" aria-hidden />
                    {proprietario.phone}
                    {urlWhatsApp && (
                      <Link
                        href={urlWhatsApp}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Conversar no WhatsApp"
                        className="text-success-muted-foreground hover:opacity-80"
                      >
                        <MessageCircle className="size-3.5" aria-hidden />
                      </Link>
                    )}
                  </span>
                )}
              </div>
              {ultimaValidacaoConcluidaEm && (
                <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CircleCheck className="size-3.5" aria-hidden />
                  Última confirmação em {ultimaValidacaoConcluidaEm}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditando(true)}>
              Alterar proprietário
            </Button>
            <BotaoDesvincular acaoDesvincular={acaoDesvincular} />
          </div>
        </div>

        {!imovelArquivado &&
          (proprietario.email ? (
            <SolicitarValidacaoButton action={acaoSolicitarValidacao} />
          ) : (
            <Alert>
              <AlertDescription>
                Este proprietário não tem e-mail cadastrado.{" "}
                <Link href="/app/clientes" className="font-medium underline underline-offset-2">
                  Atualize o cadastro
                </Link>{" "}
                antes de solicitar a validação.
              </AlertDescription>
            </Alert>
          ))}
      </CardContent>
    </Card>
  );
}
