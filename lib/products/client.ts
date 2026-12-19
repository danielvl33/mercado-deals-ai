import { z } from "zod";
import type { Offer } from "./types";
import {
  offerSchema,
  offersResponseSchema,
  productInputSchema,
  type ProductInput,
} from "./validation";

const errorSchema = z.object({ error: z.string() });

export async function listOffers(): Promise<{ offers: Offer[]; source: "mock" | "postgres" }> {
  const response = await fetch("/api/offers", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Não foi possível carregar as ofertas.");
  }
  const parsed = offersResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error("A resposta de ofertas está em formato inválido.");
  }
  return parsed.data;
}

export async function createOffer(input: ProductInput): Promise<Offer> {
  const product = productInputSchema.parse(input);
  const response = await fetch("/api/offers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(product),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = errorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível salvar a oferta.");
  }
  const offer = offerSchema.safeParse(payload);
  if (!offer.success) {
    throw new Error("A resposta de oferta está em formato inválido.");
  }
  return offer.data;
}
