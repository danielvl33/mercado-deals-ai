import "server-only";

import { MockOfferSource, type OfferSource } from "./adapter";
import { PrismaOfferSource } from "./prisma-adapter";
import type { Offer } from "./types";
import { productInputSchema, type ProductInput } from "./validation";

const offerSource: OfferSource = process.env.DATABASE_URL
  ? new PrismaOfferSource()
  : new MockOfferSource();

export async function listOffers(): Promise<Offer[]> {
  return offerSource.listOffers();
}

export async function getOfferById(id: string): Promise<Offer | null> {
  return offerSource.getOfferById(id);
}

export async function createOffer(input: ProductInput): Promise<Offer> {
  const validatedInput = productInputSchema.parse(input);
  return offerSource.createManualOffer(validatedInput);
}
