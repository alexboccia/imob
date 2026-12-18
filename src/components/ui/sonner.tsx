"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // Sucesso em cor de destaque (verde) — antes, todos os tipos
          // usavam o mesmo fundo neutro do popover, só diferindo pelo
          // ícone; ação salva/excluída/alterada agora se destaca
          // visualmente. Erro/aviso/info seguem o padrão neutro já usado
          // no resto do design system para esses estados (ver Alert
          // variant="destructive": bg-card + text-destructive, nunca
          // preenchimento sólido).
          success: "!bg-success !text-success-foreground !border-success",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
