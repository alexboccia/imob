import type { IntegrationProvider } from "@/generated/prisma/enums";

// =======================================================================
// Catálogo de portais suportados (Fase 148)
// =======================================================================
// FIXO no código, não em banco: a lista de portais é parte do produto
// (cada um tem gerador de XML e regras próprias versionadas junto do
// deploy), não um dado que uma organização cadastra. O que É dado de
// organização é OrganizationIntegration (habilitado, token, contato).
//
// `formato` decide qual gerador roda (src/lib/integracoes/feeds/):
// - VRSYNC: EIMOVEL e Loft confirmaram o mesmo padrão (ListingDataFeed,
//   https://developers.grupozap.com/feeds/vrsync) — um gerador serve os
//   dois, só muda o Header/ContactInfo por organização.
// - CRECI_XML: formato próprio recomendado pela documentação oficial do
//   Portal CRECI (ajuda.portalcreci.org.br), não o modelo ZAP legado.
//
// `especificacaoPublica: false` (Buskaza, Deztop) significa que NENHUMA
// das páginas oficiais investigadas publica um schema de campos — só
// confirmam que o portal É gratuito e que aceita XML, mas o formato
// exato depende de contato comercial/parceiro de integração. Por isso
// estes dois ficam com conector preparado (config, seleção de imóveis,
// Central de Integrações) mas sem gerador de XML: habilitar um deles
// deixa status PENDING até a especificação ser obtida, nunca gera um
// feed inventado.
export type FormatoFeed = "VRSYNC" | "CRECI_XML";

export type ProvedorIntegracao = {
  id: IntegrationProvider;
  nome: string;
  site: string;
  documentacao: string;
  formato: FormatoFeed | null;
  especificacaoPublica: boolean;
  // Loft: gratuito, mas "exclusivo para parceiros Loft" com aprovação
  // manual — o conector e o gerador VRSync funcionam, mas o feed só tem
  // efeito real depois que a organização for aprovada como parceira,
  // fora do controle deste sistema.
  exigeParceria: boolean;
  observacao: string;
};

export const PROVEDORES: Record<IntegrationProvider, ProvedorIntegracao> = {
  CRECI: {
    id: "CRECI",
    nome: "CRECI Brasil",
    site: "https://portalcreci.org.br",
    documentacao: "https://ajuda.portalcreci.org.br/documenta%C3%A7%C3%A3o-integra%C3%A7%C3%A3o-xml",
    formato: "CRECI_XML",
    especificacaoPublica: true,
    exigeParceria: false,
    observacao:
      "Gratuito para corretores com CRECI regular. O portal lê a URL do feed uma vez por dia (leitura integral: quem sai do XML sai do portal).",
  },
  EIMOVEL: {
    id: "EIMOVEL",
    nome: "EIMOVEL",
    site: "https://eimovel.com.br",
    documentacao: "https://eimovel.com.br/integracao-xml",
    formato: "VRSYNC",
    especificacaoPublica: true,
    exigeParceria: false,
    observacao:
      "Gratuito atualmente (\"para corretores e imobiliárias\"). Cadastro da URL do feed é feito por formulário, revisado manualmente pela equipe do portal antes de ativar a leitura (a cada 12h).",
  },
  BUSKAZA: {
    id: "BUSKAZA",
    nome: "Buskaza",
    site: "https://www.buskaza.com.br",
    documentacao: "https://www.buskaza.com.br/cadastrar/anunciantes",
    formato: null,
    especificacaoPublica: false,
    exigeParceria: false,
    observacao:
      "Anúncios gratuitos para corretores/imobiliárias, mas o portal não publica o schema XML: integração é feita só através de um software parceiro, com link de integração fornecido por ele. Sem especificação própria, não há gerador de feed — pendente de contato comercial.",
  },
  DEZTOP: {
    id: "DEZTOP",
    nome: "Deztop",
    site: "https://deztop.com",
    documentacao: "https://deztop.com/br/integracao",
    formato: null,
    especificacaoPublica: false,
    exigeParceria: false,
    observacao:
      "Integração e publicação gratuitas, leitura a cada 24h. A página só diz aceitar \"os principais formatos de XML do mercado\", sem publicar um schema — pendente de confirmação do formato exato com a equipe do portal antes de implementar o gerador.",
  },
  LOFT: {
    id: "LOFT",
    nome: "Portal Loft",
    site: "https://loft.com.br",
    documentacao: "https://loft.com.br/para-imobiliarias/portal-loft/",
    formato: "VRSYNC",
    especificacaoPublica: true,
    exigeParceria: true,
    observacao:
      "Publicação gratuita e ilimitada, mas exclusiva para imobiliárias aprovadas como parceiras Loft (cadastro manual via formulário). Usa o mesmo padrão VRSync do EIMOVEL — o feed já funciona tecnicamente, mas só tem efeito real após a aprovação de parceria, feita fora deste sistema.",
  },
};

export function listarProvedores(): ProvedorIntegracao[] {
  return Object.values(PROVEDORES);
}

export function obterProvedor(provider: IntegrationProvider): ProvedorIntegracao {
  return PROVEDORES[provider];
}
