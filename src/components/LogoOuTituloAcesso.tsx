import Image from "next/image";
import { CardTitle } from "@/components/ui/card";
import { larguraCaixaLogo } from "@/lib/logo";

type PropsLogo = { nome: string; logo: string | null; logoAltura: number | null };

// Só a imagem (ou nada, sem fallback de texto) — usada quando a página
// já tem seu PRÓPRIO título descrevendo a ação ("Recuperar senha", "Nova
// senha"): o logo ali é identidade visual adicional, nunca substitui o
// título. Mesma fórmula de altura/largura do SiteHeader (object-contain,
// nunca distorce).
export function LogoOrganizacao({ nome, logo, logoAltura }: PropsLogo) {
  if (!logo) return null;

  const altura = logoAltura && logoAltura > 0 ? logoAltura : 48;
  const largura = larguraCaixaLogo(altura);

  return (
    <span className="relative mx-auto mb-2 block max-w-full" style={{ height: altura, width: largura }}>
      <Image src={logo} alt={nome} fill sizes={`${largura}px`} className="object-contain" priority />
    </span>
  );
}

// Logo OU nome como título principal — usada só em /app/login, onde não
// existe um título de ação separado: a identidade da organização É o
// título da tela.
export function LogoOuTituloAcesso({ nome, logo, logoAltura }: PropsLogo) {
  if (!logo) return <CardTitle>{nome}</CardTitle>;
  return <LogoOrganizacao nome={nome} logo={logo} logoAltura={logoAltura} />;
}
