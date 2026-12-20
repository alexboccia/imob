// Fase 145 — rótulos em português dos enums de validação de imóveis.
// Centralizado (como STATUS_IMOVEL_LABEL em src/lib/format.ts) para a
// listagem administrativa, os filtros e a tela de revisão usarem
// sempre o mesmo texto.

export const STATUS_VALIDACAO_LABEL: Record<string, string> = {
  AGUARDANDO_ENVIO: "Aguardando envio",
  AGUARDANDO_PROPRIETARIO: "Aguardando proprietário",
  AGUARDANDO_ANALISE: "Aguardando análise",
  CONFIRMADO: "Confirmado",
  ATUALIZADO: "Atualizado",
  REJEITADO: "Rejeitado",
  EXPIRADO: "Expirado",
  CANCELADO: "Cancelado",
  FALHA_ENVIO: "Falha no envio",
};

export const DECISAO_VALIDACAO_LABEL: Record<string, string> = {
  CONFIRMA_TUDO: "Confirmou tudo certo",
  PROPOE_ALTERACAO: "Propôs alteração",
  VENDIDO: "Informou que foi vendido",
  ALUGADO: "Informou que foi alugado",
  INDISPONIVEL: "Informou indisponibilidade",
  REMOVER_ANUNCIO: "Pediu para remover o anúncio",
};

export const CAMPO_PROPOSTO_LABEL: Record<string, string> = {
  price: "Preço de venda",
  rentPrice: "Preço de locação",
  condoFee: "Condomínio",
  propertyTax: "IPTU",
  totalArea: "Área total",
  privateArea: "Área útil",
  bedrooms: "Dormitórios",
  suites: "Suítes",
  bathrooms: "Banheiros",
  parkingSpots: "Vagas",
  observacoes: "Observações",
};
