"use client";

import { useActionState } from "react";
import { pedirRecuperacaoSenhaPlataforma } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function RecuperarSenhaForm() {
  const [estado, formAction, pendente] = useActionState(pedirRecuperacaoSenhaPlataforma, {
    enviado: false,
  });

  // Mesma frase condicional do formulário de /app, pelo mesmo motivo:
  // verdadeira nos dois casos, não confirma nem nega que o e-mail é de
  // um PlatformOperator.
  if (estado.enviado) {
    return (
      <p role="status" className="text-sm text-slate-400">
        Se existir uma conta com esse e-mail, enviamos as instruções para criar uma nova
        senha. Verifique também a caixa de spam.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-slate-200">
          E-mail
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="border-slate-700 bg-slate-800 text-slate-50"
        />
      </div>
      <Button type="submit" disabled={pendente} className="w-full">
        {pendente ? "Enviando..." : "Enviar link de recuperação"}
      </Button>
    </form>
  );
}
