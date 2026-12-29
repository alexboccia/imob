import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ReenviarConviteForm } from "../ReenviarConviteForm";

type Membro = {
  id: string;
  role: string;
  status: string;
  user: { name: string; email: string };
};

type Organization = { members: Membro[] };

// Fase 151.2 — Usuários: nunca expõe senha/hash/token (os campos
// selecionados pela página nem trazem isso) — mesma lista já existente,
// só movida para aba própria.
export function UsuariosTab({
  organization,
  convitePendente,
}: {
  organization: Organization;
  convitePendente: { organizationId: string; user: { email: string; name: string } } | undefined;
}) {
  const porPerfil = organization.members.reduce<Record<string, number>>((acc, m) => {
    acc[m.role] = (acc[m.role] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {convitePendente && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Convite pendente</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-2">
              {convitePendente.user.name} ainda não ativou a conta. Reenvie o convite para o e-mail atual ou corrija
              o endereço abaixo.
            </p>
            <ReenviarConviteForm
              organizationId={convitePendente.organizationId}
              emailAtual={convitePendente.user.email}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Membros ({organization.members.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2 text-sm">
            {Object.entries(porPerfil).map(([role, total]) => (
              <Badge key={role} variant="outline">
                {role}: {total}
              </Badge>
            ))}
          </div>
          <div className="divide-y">
            {organization.members.map((membro) => (
              <div key={membro.id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <p className="font-medium">{membro.user.name}</p>
                  <p className="text-muted-foreground">{membro.user.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{membro.role}</Badge>
                  <Badge variant={membro.status === "ACTIVE" ? "default" : "secondary"}>{membro.status}</Badge>
                </div>
              </div>
            ))}
            {organization.members.length === 0 && (
              <p className="text-sm text-muted-foreground py-2">Nenhum membro ainda.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
