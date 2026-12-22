// `Property.type` é texto livre, configurável por organização
// (PropertyTypeOption) — não um enum fechado. Os portais externos, por
// outro lado, exigem um valor de uma lista fechada deles (VRSync
// PropertyType, CRECI master_type/type). Este mapa cobre os nomes mais
// comuns em português (os mesmos usados nos dados de exemplo/seed do
// projeto); um tipo não mapeado fica PENDING na elegibilidade em vez de
// arriscar um valor errado no feed.

const NORMALIZAR = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

// Valores aceitos pelo VRSync (ListingDataFeed), confirmados na
// documentação oficial do EIMOVEL (developers.grupozap.com/feeds/vrsync).
const MAPA_VRSYNC: Record<string, string> = {
  casa: "Residential / Home",
  sobrado: "Residential / Sobrado",
  apartamento: "Residential / Apartment",
  flat: "Residential / Apartment",
  studio: "Residential / Apartment",
  cobertura: "Residential / Apartment",
  condominio: "Residential / Condo",
  "casa em condominio": "Residential / Condo",
  terreno: "Residential / Land Lot",
  "terreno residencial": "Residential / Land Lot",
  lote: "Residential / Land Lot",
  fazenda: "Residential / Farm Ranch",
  sitio: "Residential / Farm Ranch",
  chacara: "Residential / Farm Ranch",
  "terreno comercial": "Commercial / Land Lot",
  galpao: "Commercial / Industrial",
  industrial: "Commercial / Industrial",
  "ponto comercial": "Commercial / Business",
  loja: "Commercial / Business",
  "sala comercial": "Commercial / Office",
  escritorio: "Commercial / Office",
  predio: "Commercial / Building",
  "predio comercial": "Commercial / Building",
};

// master_type/type do formato "Padrão Portal CRECI". A documentação
// oficial não publica a tabela completa de códigos (ela vive numa
// planilha anexa, fora do alcance de leitura automática) — os pares
// abaixo seguem o único exemplo documentado ("M-1-T-1" para
// apartamento/moradia) e replicam o MESMO padrão "M-<n>-T-<n>" por
// categoria, até a tabela oficial completa ser confirmada com o portal.
const MAPA_CRECI: Record<string, { masterType: string; type: string }> = {
  apartamento: { masterType: "M-1", type: "M-1-T-1" },
  flat: { masterType: "M-1", type: "M-1-T-1" },
  studio: { masterType: "M-1", type: "M-1-T-1" },
  cobertura: { masterType: "M-1", type: "M-1-T-1" },
  casa: { masterType: "M-2", type: "M-2-T-1" },
  sobrado: { masterType: "M-2", type: "M-2-T-1" },
  "casa em condominio": { masterType: "M-2", type: "M-2-T-2" },
  condominio: { masterType: "M-2", type: "M-2-T-2" },
  terreno: { masterType: "M-3", type: "M-3-T-1" },
  "terreno residencial": { masterType: "M-3", type: "M-3-T-1" },
  lote: { masterType: "M-3", type: "M-3-T-1" },
  "sala comercial": { masterType: "M-4", type: "M-4-T-1" },
  escritorio: { masterType: "M-4", type: "M-4-T-1" },
  loja: { masterType: "M-4", type: "M-4-T-2" },
  "ponto comercial": { masterType: "M-4", type: "M-4-T-2" },
  galpao: { masterType: "M-4", type: "M-4-T-3" },
  industrial: { masterType: "M-4", type: "M-4-T-3" },
};

export function tipoVrsync(tipo: string): string | null {
  return MAPA_VRSYNC[NORMALIZAR(tipo)] ?? null;
}

export function tipoCreci(tipo: string): { masterType: string; type: string } | null {
  return MAPA_CRECI[NORMALIZAR(tipo)] ?? null;
}
