import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { RecuperarSenhaForm } from "./RecuperarSenhaForm";

// Pedido de recuperação do Platform Admin. Página pública, sem sessão —
// mesmo tom visual de /platform/login (fundo escuro), pra quem chega
// aqui nunca duvidar que ainda está na área restrita da equipe Syntaks.
export default function RecuperarSenhaPlataformaPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <Card className="w-full max-w-sm border-slate-800 bg-slate-900 text-slate-50">
        <CardHeader className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Syntaks Platform
          </p>
          <CardTitle className="text-slate-50">Recuperar senha</CardTitle>
          <CardDescription className="text-slate-400">
            Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RecuperarSenhaForm />
          <Link
            href="/platform/login"
            className="block text-center text-sm text-slate-400 underline-offset-4 hover:underline"
          >
            Voltar para o login
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
