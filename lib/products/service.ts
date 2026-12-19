import "server-only";

import { MockProductSourceAdapter, type ProductSourceAdapter } from "./adapter";
import { PrismaProductSourceAdapter } from "./prisma-adapter";
import type { Offer } from "./types";
import { productInputSchema, type ProductInput } from "./validation";

const sourceAdapter: ProductSourceAdapter = process.env.DATABASE_URL
  ? new PrismaProductSourceAdapter()
  : new MockProductSourceAdapter();

export async function listOffers(): Promise<Offer[]> {
  return sourceAdapter.listOffers();
}

export async function getOfferById(id: string): Promise<Offer | null> {
  return sourceAdapter.getOfferById(id);
}

export async function createOffer(input: ProductInput): Promise<Offer> {
  const validatedInput = productInputSchema.parse(input);
  return sourceAdapter.createManualOffer(validatedInput);
}
