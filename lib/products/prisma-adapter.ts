import { prisma } from "@/lib/db/prisma";
import type {
  Offer as DatabaseOffer,
  OfferSource as DatabaseOfferSource,
  OfferStatus as DatabaseOfferStatus,
} from "@prisma/client";
import type { ProductSourceAdapter } from "./adapter";
import type { Offer, OfferSource, OfferStatus } from "./types";
import { productInputSchema, type ProductInput } from "./validation";

const databaseStatus: Record<OfferStatus, "READY" | "DRAFT" | "PAUSED" | "QUEUED" | "PUBLISHED"> = {
  Pronta: "READY",
  Rascunho: "DRAFT",
  Pausada: "PAUSED",
  Enfileirada: "QUEUED",
  Publicada: "PUBLISHED",
};
const applicationStatus: Record<DatabaseOfferStatus, OfferStatus> = {
  READY: "Pronta",
  DRAFT: "Rascunho",
  PAUSED: "Pausada",
  QUEUED: "Enfileirada",
  PUBLISHED: "Publicada",
};
const applicationSource: Record<DatabaseOfferSource, OfferSource> = {
  MOCK: "mock",
  MANUAL: "manual",
  OFFICIAL: "official",
};

function toApplicationOffer(record: DatabaseOffer): Offer {
  return {
    id: record.id,
    name: record.name,
    category: record.category,
    price: record.price.toNumber(),
    oldPrice: record.oldPrice?.toNumber() ?? null,
    commission: record.commission?.toNumber() ?? null,
    status: applicationStatus[record.status],
    sourceUrl: record.sourceUrl,
    affiliateUrl: record.affiliateUrl,
    source: applicationSource[record.source],
  };
}

export class PrismaProductSourceAdapter implements ProductSourceAdapter {
  async listOffers(): Promise<Offer[]> {
    const records = await prisma.offer.findMany({ orderBy: { createdAt: "desc" } });
    return records.map(toApplicationOffer);
  }

  async getOfferById(id: string): Promise<Offer | null> {
    const record = await prisma.offer.findUnique({ where: { id } });
    return record ? toApplicationOffer(record) : null;
  }

  async createManualOffer(input: ProductInput): Promise<Offer> {
    const product = productInputSchema.parse(input);
    const record = await prisma.offer.create({
      data: {
        name: product.name,
        category: product.category,
        price: product.price,
        oldPrice: product.price,
        sourceUrl: product.sourceUrl,
        affiliateUrl: product.affiliateUrl ?? null,
        source: "MANUAL",
        status: databaseStatus.Rascunho,
      },
    });
    return toApplicationOffer(record);
  }
}
