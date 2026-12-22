import type { IntegrationProvider } from "@/generated/prisma/enums";
import type { ImovelParaFeed } from "./imovel-para-feed";
import { tipoVrsync, tipoCreci } from "./tipo-imovel-mapa";
import { obterProvedor } from "./provedores";

export type ResultadoElegibilidade = {
  elegivel: boolean;
  camposPendentes: string[];
};

// Checagem DELIBERADAMENTE conservadora: na ausência de um campo
// obrigatório documentado oficialmente (CRECI esconde a lista real numa
// planilha anexa não lida; Buskaza/Deztop não publicam nenhum schema),
// prefere marcar PENDING a enviar um XML que o portal rejeitaria ou,
// pior, aceitaria com dado incompleto.
export function avaliarElegibilidade(
  imovel: ImovelParaFeed,
  provider: IntegrationProvider
): ResultadoElegibilidade {
  const provedor = obterProvedor(provider);
  const camposPendentes: string[] = [];

  if (!provedor.especificacaoPublica || provedor.formato === null) {
    return {
      elegivel: false,
      camposPendentes: ["especificação do portal ainda não disponível publicamente"],
    };
  }

  // Preço: pelo menos um valor coerente com a finalidade do imóvel.
  // EIMOVEL confirmou que só aceita imóveis à venda (rental-only é
  // ignorado) — a mesma regra é aplicada ao Loft por precaução, já que
  // o formato é idêntico (VRSync) e a documentação do Loft não trata
  // aluguel explicitamente.
  if (provedor.formato === "VRSYNC") {
    if (imovel.purpose === "RENT") {
      camposPendentes.push("portal só aceita imóveis à venda (este é só para aluguel)");
    } else if (imovel.price === null) {
      camposPendentes.push("preço de venda");
    }
    if (tipoVrsync(imovel.type) === null) {
      camposPendentes.push(`tipo "${imovel.type}" sem mapeamento para o padrão do portal`);
    }
  }

  if (provedor.formato === "CRECI_XML") {
    const temPrecoVenda = imovel.purpose !== "RENT" && imovel.price !== null;
    const temPrecoAluguel = imovel.purpose !== "SALE" && imovel.rentPrice !== null;
    if (!temPrecoVenda && !temPrecoAluguel) {
      camposPendentes.push("preço (venda ou aluguel, conforme a finalidade)");
    }
    if (tipoCreci(imovel.type) === null) {
      camposPendentes.push(`tipo "${imovel.type}" sem mapeamento para o padrão do portal`);
    }
  }

  if (!imovel.street || !imovel.number) camposPendentes.push("endereço (rua e número)");
  if (!imovel.zipCode) camposPendentes.push("CEP");
  if (!imovel.totalArea && !imovel.privateArea) camposPendentes.push("área");
  if (imovel.media.length === 0) camposPendentes.push("ao menos uma foto");

  return { elegivel: camposPendentes.length === 0, camposPendentes };
}
