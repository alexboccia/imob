import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { geocodificarEndereco } from "@/lib/geocoding";

export async function GET(request: Request) {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  const organizationId = await requireOrganizationId();

  const { searchParams } = new URL(request.url);
  const logradouro = searchParams.get("logradouro")?.trim() ?? "";
  const numero = searchParams.get("numero")?.trim() ?? "";
  const bairro = searchParams.get("bairro")?.trim() ?? "";
  const cidade = searchParams.get("cidade")?.trim() ?? "";
  const estado = searchParams.get("estado")?.trim() ?? "";

  if (!cidade || !estado) {
    return NextResponse.json(
      { erro: "Preencha ao menos o bairro e a cidade." },
      { status: 400 }
    );
  }

  let resultado: { latitude: number; longitude: number } | null;
  try {
    resultado = await geocodificarEndereco(
      { logradouro, numero, bairro, cidade, estado },
      organizationId
    );
  } catch {
    return NextResponse.json(
      { erro: "Falha ao buscar coordenadas" },
      { status: 502 }
    );
  }

  if (!resultado) {
    return NextResponse.json(
      { erro: "Endereço não encontrado. Ajuste manualmente no mapa." },
      { status: 404 }
    );
  }

  return NextResponse.json(resultado);
}
