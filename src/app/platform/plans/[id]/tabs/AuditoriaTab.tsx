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

// Fase 152.3 — Auditoria: reaproveita PlatformAuditLog (entity="Plan"),
// mesmo padrão de AuditoriaTab de Organizations (Fase 151.2). metadata
// bruto nunca é renderizado aqui.
export function AuditoriaTab({ planId, logs }: { planId: string; logs: LogDeAuditoria[] }) {
  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        <div className="flex justify-end">
          <Link href={`/platform/audit?search=${planId}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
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
              <p className="text-muted-foreground">por {log.platformOperator.name}</p>
            </div>
          ))}
          {logs.length === 0 && (
            <p className="py-2 text-sm text-muted-foreground">Nenhum registro de auditoria para este plano.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
