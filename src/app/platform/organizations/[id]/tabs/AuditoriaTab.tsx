import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LogDeAuditoria = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  createdAt: Date;
  platformOperator: { name: string };
};

// Fase 151.2 — Auditoria: reaproveita PlatformAuditLog (já tinha o
// campo organizationId, nunca usado por uma tela dedicada a UMA
// organização antes). Nenhum dado sensível é exibido — `metadata` do
// log nunca é renderizado aqui (mesma regra do próprio schema: "nunca
// senha/token/cookie/secret/connection string").
export function AuditoriaTab({
  organizationId,
  logs,
}: {
  organizationId: string;
  logs: LogDeAuditoria[];
}) {
  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        <div className="flex justify-end">
          <Link
            href={`/platform/audit?search=${organizationId}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Ver auditoria completa
          </Link>
        </div>
        <div className="divide-y">
          {logs.map((log) => (
            <div key={log.id} className="py-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium">{log.action}</span>
                <span className="text-muted-foreground">{log.createdAt.toLocaleString("pt-BR")}</span>
              </div>
              <p className="text-muted-foreground">
                {log.entity}
                {log.entityId ? ` · ${log.entityId}` : ""} — por {log.platformOperator.name}
              </p>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="py-2 text-sm text-muted-foreground">Nenhum registro de auditoria para esta organização.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
