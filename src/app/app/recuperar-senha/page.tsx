import Link from "next/link";
import { resolverIdentidadeVisual } from "@/lib/identidade-visual-login";
import { LogoOrganizacao } from "@/components/LogoOuTituloAcesso";
import { temaCssVars } from "@/lib/branding/tema-css-vars";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { RecuperarSenhaForm } from "./RecuperarSenhaForm";

// Pedido de recuperação. Página pública, sem sessão — mesma resolução
// de identidade visual do /app/login (ver @/lib/identidade-visual-login):
// domínio custom ou reservado mostram o logo e o tema (cor) da
// organização, senão a marca e a paleta genéricas.
export default async function RecuperarSenhaPage() {
  const { nome, logo, logoAltura, tema } = await resolverIdentidadeVisual();

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-muted/40 px-4"
      style={temaCssVars(tema)}
    >
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <LogoOrganizacao nome={nome} logo={logo} logoAltura={logoAltura} />
          <CardTitle>Recuperar senha</CardTitle>
          <CardDescription>
            Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RecuperarSenhaForm />
          <Link
            href="/app/login"
            className="block text-center text-sm text-primary underline-offset-4 hover:underline"
          >
            Voltar para o login
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
