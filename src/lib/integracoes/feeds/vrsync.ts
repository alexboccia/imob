import type { ImovelParaFeed } from "../imovel-para-feed";
import { cdata, numeroSemSeparador, inteiro } from "../xml-escape";
import { tipoVrsync } from "../tipo-imovel-mapa";

export type CabecalhoVrsync = {
  provider: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

// Formato VRSync (ListingDataFeed) — mesmo padrão confirmado na
// documentação oficial do EIMOVEL (developers.grupozap.com/feeds/vrsync,
// usado por VivaReal/Grupo OLX) e citado explicitamente pelo Portal
// Loft. Um gerador serve os dois portais: a única diferença entre eles
// é o Header/ContactInfo, que vem da configuração da organização.
//
// property.id entra direto como ListingID: já é permanente, único e
// estável — não existe um segundo identificador pra manter sincronizado.
export function gerarFeedVrsync(
  cabecalho: CabecalhoVrsync,
  imoveis: ImovelParaFeed[]
): string {
  const header = `  <Header>
    <Provider>${cdata(cabecalho.provider)}</Provider>
    <Email>${cdata(cabecalho.contactEmail ?? "")}</Email>
    <ContactName>${cdata(cabecalho.contactName ?? cabecalho.provider)}</ContactName>
    <PublishDate>${new Date().toISOString()}</PublishDate>
    <Telephone>${cdata(cabecalho.contactPhone ?? "")}</Telephone>
  </Header>`;

  const listagens = imoveis.map(listagemVrsync).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ListingDataFeed xmlns="http://www.vivareal.com/schemas/1.0/VRSync" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.vivareal.com/schemas/1.0/VRSync http://xml.vivareal.com/vrsync.xsd">
${header}
  <Listings>
${listagens}
  </Listings>
</ListingDataFeed>
`;
}

function listagemVrsync(imovel: ImovelParaFeed): string {
  const tipo = tipoVrsync(imovel.type) ?? "Residential / Apartment";
  const fotos = imovel.media
    .map(
      (m) =>
        `        <Item medium="image"${m.isCover ? ' primary="true"' : ""}>${cdata(m.url)}</Item>`
    )
    .join("\n");
  const area = imovel.privateArea ?? imovel.totalArea;

  return `    <Listing>
      <ListingID>${imovel.id}</ListingID>
      <Title>${cdata(imovel.title)}</Title>
      <TransactionType>For Sale</TransactionType>
      <Media>
${fotos}
      </Media>
      <Details>
        <PropertyType>${tipo}</PropertyType>
        <Description>${cdata(imovel.description)}</Description>
        <ListPrice currency="BRL">${inteiro(imovel.price ? Math.round(Number(imovel.price)) : 0)}</ListPrice>
        ${imovel.condoFee ? `<PropertyAdministrationFee currency="BRL">${inteiro(Math.round(Number(imovel.condoFee)))}</PropertyAdministrationFee>` : ""}
        ${imovel.propertyTax ? `<Iptu currency="BRL" period="Yearly">${inteiro(Math.round(Number(imovel.propertyTax)))}</Iptu>` : ""}
        ${area ? `<LivingArea unit="square metres">${numeroSemSeparador(area)}</LivingArea>` : ""}
        <Bedrooms>${inteiro(imovel.bedrooms)}</Bedrooms>
        <Bathrooms>${inteiro(imovel.bathrooms)}</Bathrooms>
        <Suites>${inteiro(imovel.suites)}</Suites>
        <Garage>${inteiro(imovel.parkingSpots)}</Garage>
      </Details>
      <Location displayAddress="All">
        <Country abbreviation="BR">Brasil</Country>
        <State abbreviation="${imovel.state}">${imovel.state}</State>
        <City>${cdata(imovel.city)}</City>
        <Neighborhood>${cdata(imovel.neighborhood)}</Neighborhood>
        <Address>${cdata(imovel.street)}</Address>
        <StreetNumber>${cdata(imovel.number)}</StreetNumber>
        <PostalCode>${cdata(imovel.zipCode)}</PostalCode>
      </Location>
    </Listing>`;
}
