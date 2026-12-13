import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import { TarefaLimpezaCard } from "./TarefaLimpezaCard";

// =======================================================================
// Limpeza de storage de organizações excluídas (Fase 120-D)
// =======================================================================
// Lista as tarefas registradas em PlatformStorageCleanupTask — nunca
// executa nada aqui (page.tsx é só leitura). O dry-run e o
// processamento real vivem em ./actions.ts, acionados pelos botões do
// client component abaixo.

export default async function StorageCleanupPage() {
  await requirePlatformOperator();

  const tarefas = await prisma.platformStorageCleanupTask.findMany({
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Limpeza de storage</h1>
        <p className="text-sm text-muted-foreground">
          Objetos do Cloudflare R2 pertencentes a organizações já excluídas. Cada tarefa só
          pode ser processada 30 dias após a exclusão da organização, nunca antes. Nenhuma
          remoção é automática — cada uma exige confirmação explícita.
        </p>
      </div>

      {tarefas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma tarefa de limpeza pendente.</p>
      ) : (
        <div className="space-y-3">
          {tarefas.map((tarefa) => (
            <TarefaLimpezaCard
              key={tarefa.id}
              tarefa={{
                id: tarefa.id,
                organizationSlug: tarefa.organizationSlug,
                prefix: tarefa.prefix,
                status: tarefa.status,
                requestedAt: tarefa.requestedAt.toISOString(),
                eligibleAt: tarefa.eligibleAt.toISOString(),
                attempts: tarefa.attempts,
                lastError: tarefa.lastError,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
