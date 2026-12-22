import type { ImovelParaFeed } from "../imovel-para-feed";
import { cdata, numeroSemSeparador, inteiro } from "../xml-escape";
import { tipoCreci } from "../tipo-imovel-mapa";

// Padrão "Portal CRECI" (recomendado pela própria documentação oficial,
// não o modelo ZAP legado) — ver
// ajuda.portalcreci.org.br/documentação-integração-xml.
//
// A tabela de campos obrigatórios/opcionais do CRECI vive numa planilha
// anexa que não foi lida (fora do alcance de leitura automática desta
// fase); este gerador implementa só os campos confirmados no exemplo
// documentado na própria página. `reference_code` usa property.id —
// já é permanente e único, sem precisar de um segundo identificador.
export function gerarFeedCreci(creci: string, imoveis: ImovelParaFeed[]): string {
  const listagens = imoveis.map(listagemCreci).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<publish xmlns="http://tempuri.org/XMLSchema1.xsd">
  <client_info>
    <creci>${cdata(creci)}</creci>
  </client_info>
  <properties>
${listagens}
  </properties>
</publish>
`;
}

function listagemCreci(imovel: ImovelParaFeed): string {
  const tipo = tipoCreci(imovel.type) ?? { masterType: "M-1", type: "M-1-T-1" };
  const area = imovel.privateArea ?? imovel.totalArea;
  const fotos = imovel.media
    .map(
      (m, i) =>
        `      <photo>
        <order>${i + 1}</order>
        <big_file_url>${cdata(m.url)}</big_file_url>
        <small_file_url>${cdata(m.url)}</small_file_url>
        <label></label>
      </photo>`
    )
    .join("\n");

  return `    <property>
      <common_data>
        <total_area>${numeroSemSeparador(area)}</total_area>
        <useful_area>${numeroSemSeparador(imovel.privateArea ?? area)}</useful_area>
        <obs>${cdata(imovel.description)}</obs>
        <reference_code>${imovel.id}</reference_code>
        <master_type>${tipo.masterType}</master_type>
        <type>${tipo.type}</type>
      </common_data>
      <purpose>
        <rent_price>${imovel.purpose !== "SALE" && imovel.rentPrice ? numeroSemSeparador(imovel.rentPrice) : ""}</rent_price>
        <rent_available>${imovel.purpose !== "SALE" && imovel.rentPrice ? "1" : "0"}</rent_available>
        <sell_price>${imovel.purpose !== "RENT" && imovel.price ? numeroSemSeparador(imovel.price) : ""}</sell_price>
        <sell_available>${imovel.purpose !== "RENT" && imovel.price ? "1" : "0"}</sell_available>
        <condominium_value>${imovel.condoFee ? numeroSemSeparador(imovel.condoFee) : ""}</condominium_value>
        <iptu_value>${imovel.propertyTax ? numeroSemSeparador(imovel.propertyTax) : ""}</iptu_value>
      </purpose>
      <address>
        <show_map>1</show_map>
        <latitude>${imovel.latitude ?? ""}</latitude>
        <longitude>${imovel.longitude ?? ""}</longitude>
        <show_address>1</show_address>
        <type_address>Rua</type_address>
        <street_address>${cdata(imovel.street)}</street_address>
        <number>${cdata(imovel.number)}</number>
        <supplements>${cdata(imovel.complement)}</supplements>
        <neighborhood>${cdata(imovel.neighborhood)}</neighborhood>
        <city>${cdata(imovel.city)}</city>
        <state>${imovel.state}</state>
        <zipcode>${cdata(imovel.zipCode)}</zipcode>
      </address>
      <composition>
        <kitchen>1</kitchen>
        <vagancy>${inteiro(imovel.parkingSpots)}</vagancy>
        <bathroom>${inteiro(imovel.bathrooms)}</bathroom>
        <room>1</room>
        <suite>${inteiro(imovel.suites)}</suite>
        <bedroom>${inteiro(imovel.bedrooms)}</bedroom>
      </composition>
      <photos>
${fotos}
      </photos>
    </property>`;
}
