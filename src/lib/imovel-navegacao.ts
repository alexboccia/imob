import {
  House,
  Megaphone,
  MapPin,
  CircleDollarSign,
  Ruler,
  ListChecks,
  Images,
  UserRound,
  Share2,
} from "lucide-react";

// Redesign da tela de edição de imóvel — as 7 seções da navegação
// horizontal (item 6.1 da autorização), num módulo plano (sem "use
// client") para que a página (Server Component) e a barra de navegação
// (client) importem a MESMA lista. Os `id` batem com o `id` de cada
// <section> em ImovelForm.tsx — nunca strings soltas duplicadas nos
// dois lugares.
export const SECOES_IMOVEL = [
  { id: "secao-identificacao", rotulo: "Identificação", icone: House },
  { id: "secao-divulgacao", rotulo: "Divulgação", icone: Megaphone },
  { id: "secao-endereco", rotulo: "Endereço", icone: MapPin },
  { id: "secao-valores", rotulo: "Valores", icone: CircleDollarSign },
  { id: "secao-medidas", rotulo: "Medidas e cômodos", icone: Ruler },
  { id: "secao-caracteristicas", rotulo: "Características", icone: ListChecks },
  // "Materiais de apresentação" e "O que tem por perto" continuam
  // montadas logo depois desta seção (nenhum campo/seção foi removido),
  // só não ganharam item próprio na barra — a autorização original
  // especificou exatamente estes 7 nomes, nem mais nem menos.
  { id: "secao-fotos", rotulo: "Fotos e mídia", icone: Images },
  // Fase 145.1 — 8º item, autorizado explicitamente por uma fase
  // posterior à que fixou os 7 acima. Fica FORA de ImovelForm.tsx (e,
  // por tabela, fisicamente depois de "Fotos e mídia" na página, nunca
  // entre as outras 7): seu próprio <form> de vincular/desvincular não
  // pode ficar aninhado dentro do <form> grande do imóvel sem reproduzir
  // a mesma classe de bug de hidratação já corrigida na Fase 145 (ver
  // ImovelForm.tsx). A ordem física na página casa com a ordem nesta
  // lista de propósito — sem isso, clicar no pill "Proprietário" rolaria
  // pra um ponto da página fora de sequência com os vizinhos dele na
  // barra, o que seria confuso mesmo sem quebrar nada.
  { id: "secao-proprietario", rotulo: "Proprietário", icone: UserRound },
  // Fase 148 — mesma razão do item acima: formulários próprios
  // (selecionar/retirar por portal), não podem ficar aninhados dentro
  // do <form> grande do imóvel. "Portais externos", não "Divulgação",
  // pra não colidir com o nome da seção de selos/vitrine (linha 2
  // desta lista), que é sobre o site PRÓPRIO, não sobre terceiros.
  { id: "secao-portais", rotulo: "Portais externos", icone: Share2 },
] as const;

export type SecaoImovelId = (typeof SECOES_IMOVEL)[number]["id"];
