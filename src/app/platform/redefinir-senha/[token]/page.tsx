import Link from "next/link";
import { verificarTokenResetPlataforma } from "@/lib/acesso-token";
import { NovaSenhaForm } from "./NovaSenhaForm";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

// Definição da nova senha do Platform Admin. Mesma disciplina de
// /app/redefinir-senha/[token]/page.tsx: os três estados de falha —
// inexistente, expirado e já usado — compartilham UMA mensagem.
export default async function RedefinirSenhaPlataformaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const resultado = await verificarTokenResetPlataforma(token);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <Card className="w-full max-w-sm border-slate-800 bg-slate-900 text-slate-50">
        <CardHeader className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Syntaks Platform
          </p>
          <CardTitle className="text-slate-50">
            {resultado.valido ? "Nova senha" : "Link inválido"}
          </CardTitle>
          <CardDescription className="text-slate-400">
            {resultado.valido
              ? "Escolha a senha que você vai usar para entrar."
              : "Este link é inválido, já foi usado ou expirou."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {resultado.valido ? (
            <NovaSenhaForm token={token} />
          ) : (
            <>
              <p className="text-sm text-slate-400">
                Peça um novo link de recuperação para continuar.
              </p>
              <Link
                href="/platform/recuperar-senha"
                className="block text-center text-sm text-slate-400 underline-offset-4 hover:underline"
              >
                Pedir novo link
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
