import { resolverIdentidadeVisual } from "@/lib/identidade-visual-login";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  const { nome, logo, logoAltura, tema } = await resolverIdentidadeVisual();
  return <LoginForm nome={nome} logo={logo} logoAltura={logoAltura} tema={tema} />;
}
