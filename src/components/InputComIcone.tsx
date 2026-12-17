import type { LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Mesmo padrão já usado no site público (PainelBuscaHome.tsx): wrapper
// relativo + ícone absoluto `pointer-events-none` + padding-left no
// Input — nunca um componente de ícone "dentro" do Input em si (o
// primitive de @base-ui/react/input não tem slot pra isso).
export function InputComIcone({
  icon: Icon,
  className,
  ...props
}: { icon: LucideIcon; className?: string } & Omit<
  React.ComponentProps<typeof Input>,
  "className"
>) {
  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input className={cn("pl-8", className)} {...props} />
    </div>
  );
}
