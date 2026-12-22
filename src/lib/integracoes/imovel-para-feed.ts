import type { Prisma } from "@/generated/prisma/client";

// SELECT compartilhado por elegibilidade e por todos os geradores de
// feed — um lugar só decide quais campos de Property entram no XML,
// evitando que cada gerador monte sua própria projeção e divirja da
// checagem de elegibilidade (que precisaria olhar os mesmos campos).
export const SELECT_IMOVEL_PARA_FEED = {
  id: true,
  title: true,
  description: true,
  type: true,
  purpose: true,
  status: true,
  archivedAt: true,
  zipCode: true,
  street: true,
  number: true,
  complement: true,
  neighborhood: true,
  city: true,
  state: true,
  latitude: true,
  longitude: true,
  price: true,
  rentPrice: true,
  condoFee: true,
  propertyTax: true,
  totalArea: true,
  privateArea: true,
  bedrooms: true,
  suites: true,
  bathrooms: true,
  parkingSpots: true,
  media: {
    where: { type: "PHOTO" },
    orderBy: [{ isCover: "desc" }, { order: "asc" }] as const,
    select: { url: true, isCover: true },
  },
} satisfies Prisma.PropertySelect;

export type ImovelParaFeed = Prisma.PropertyGetPayload<{
  select: typeof SELECT_IMOVEL_PARA_FEED;
}>;
