import Link from "next/link";
import { Share2 } from "lucide-react";
import { requireOrganizationId } from "@/lib/tenant";
import { temPapel, PAPEIS_GESTAO_CONFIGURACOES } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { EstadoVazio } from "@/components/admin/ui/EstadoVazio";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { obterProvedor } from "@/lib/integracoes/provedores";
import {
  buscarVisaoGeralPortais,
  buscarImoveisComPendencia,
  buscarHistoricoIntegracoes,
} from "@/app/app/integracoes/dados";

const RÓTULO_ACAO: Record<string, string> = {
  ENABLED: "Habilitado",
  DISABLED: "Desabilitado",
  AUTO_PUBLISH_CHANGED: "Publicação automática alterada",
  TOKEN_ROTATED: "URL do feed rotacionada",
  PROPERTY_SELECTED: "Imóvel selecionado",
  PROPERTY_DESELECTED: "Imóvel retirado",
  FEED_GENERATED: "Feed gerado",
  FEED_ERROR: "Erro ao gerar feed",
};

export default async function IntegracoesPage() {
  const organizationId = await requireOrganizationId();

  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CONFIGURACOES)) {
    return (
      <div className="max-w-lg">
        <h1 className="min-w-0 break-words text-2xl font-semibold">Integrações</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas administradores podem ver as integrações com portais externos.
        </p>
      </div>
    );
  }

  const [visaoGeral, pendencias, historico] = await Promise.all([
    buscarVisaoGeralPortais(organizationId),
    buscarImoveisComPendencia(organizationId),
    buscarHistoricoIntegracoes(organizationId),
  ]);

  return (
    <div className="space-y-6">
      <div className="min-w-0">
        <h1 className="min-w-0 break-words text-2xl font-semibold">Central de Integrações</h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe a divulgação dos seus imóveis em portais externos.{" "}
          <Link href="/app/configuracoes#secao-integracoes" className="text-link hover:underline">
            Habilitar ou configurar um portal
          </Link>
          .
        </p>
      </div>

      <section className="min-w-0 space-y-4">
        <CabecalhoSecao icone={Share2} titulo="Portais habilitados" tom="azul" />
        {visaoGeral.length === 0 ? (
          <Card>
            <CardContent>
              <EstadoVazio
                icone={Share2}
                titulo="Nenhum portal habilitado"
                descricao="Vá em Configurações para habilitar o primeiro portal de divulgação."
              />
            </CardContent>
          </Card>
        ) : (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visaoGeral.map((item) => {
              const provedor = obterProvedor(item.provider);
              return (
                <Card key={item.provider}>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-medium">{provedor.nome}</h3>
                      <Badge variant={item.autoPublish ? "default" : "secondary"}>
                        {item.autoPublish ? "Automático" : "Manual"}
                      </Badge>
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-muted-foreground">Exportados</dt>
                        <dd className="font-medium">{item.contagemPorStatus.EXPORTED}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Selecionados</dt>
                        <dd className="font-medium">{item.contagemPorStatus.SELECTED}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Pendentes</dt>
                        <dd className="font-medium text-destructive">
                          {item.contagemPorStatus.PENDING}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Retirados</dt>
                        <dd className="font-medium">{item.contagemPorStatus.WITHDRAWN}</dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section className="min-w-0 space-y-4">
        <CabecalhoSecao
          icone={Share2}
          titulo="Imóveis com pendência"
          descricao="Cadastro incompleto para o formato exigido pelo portal — corrija o imóvel e ele volta a ser elegível no próximo feed."
          tom="azul"
        />
        {pendencias.length === 0 ? (
          <Card>
            <CardContent>
              <EstadoVazio icone={Share2} titulo="Nenhuma pendência no momento" />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Imóvel</TableHead>
                    <TableHead>Portal</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendencias.map((p) => (
                    <TableRow key={`${p.propertyId}-${p.provider}`}>
                      <TableCell>
                        <Link href={`/app/imoveis/${p.propertyId}`} className="text-link hover:underline">
                          {p.propertyTitle}
                        </Link>
                      </TableCell>
                      <TableCell>{obterProvedor(p.provider).nome}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{p.lastError}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>

      <section className="min-w-0 space-y-4">
        <CabecalhoSecao icone={Share2} titulo="Histórico" tom="azul" />
        {historico.length === 0 ? (
          <Card>
            <CardContent>
              <EstadoVazio icone={Share2} titulo="Nenhum evento registrado ainda" />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Portal</TableHead>
                    <TableHead>Evento</TableHead>
                    <TableHead>Detalhe</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historico.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {e.createdAt.toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell>{obterProvedor(e.provider).nome}</TableCell>
                      <TableCell>{RÓTULO_ACAO[e.action] ?? e.action}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {e.propertyTitle ?? e.message ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
