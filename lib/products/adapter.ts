import type { Offer } from "./types";
import { productInputSchema, type ProductInput } from "./validation";

export interface OfferSource {
  listOffers(): Promise<Offer[]>;
  getOfferById(id: string): Promise<Offer | null>;
  createManualOffer(input: ProductInput): Promise<Offer>;
}

export class MockOfferSource implements OfferSource {
  private readonly offers: Offer[] = [
    {
      id: "demo-1",
      name: "Fone Bluetooth sem fio",
      category: "Eletrônicos",
      price: 89.9,
      oldPrice: 149.9,
      commission: 8.5,
      status: "Pronta",
      sourceUrl: "",
      affiliateUrl: null,
      imageUrl: null,
      source: "mock",
    },
    {
      id: "demo-2",
      name: "Luminária LED de mesa",
      category: "Casa",
      price: 54.9,
      oldPrice: 79.9,
      commission: 6.2,
      status: "Rascunho",
      sourceUrl: "",
      affiliateUrl: null,
      imageUrl: null,
      source: "mock",
    },
    {
      id: "demo-3",
      name: "Mouse gamer RGB",
      category: "Informática",
      price: 69.9,
      oldPrice: 99.9,
      commission: 5.1,
      status: "Pausada",
      sourceUrl: "",
      affiliateUrl: null,
      imageUrl: null,
      source: "mock",
    },
  ];

  async listOffers(): Promise<Offer[]> {
    return this.offers.map((offer) => ({ ...offer }));
  }

  async getOfferById(id: string): Promise<Offer | null> {
    const offer = this.offers.find((item) => item.id === id);
    return offer ? { ...offer } : null;
  }

  async createManualOffer(input: ProductInput): Promise<Offer> {
    const product = productInputSchema.parse(input);
    const offer: Offer = {
      id: `manual-${Date.now()}`,
      name: product.name,
      category: product.category,
      price: product.price,
      oldPrice: product.price,
      commission: null,
      status: "Rascunho",
      sourceUrl: product.sourceUrl,
      affiliateUrl: product.affiliateUrl ?? null,
      imageUrl: product.imageUrl ?? null,
      source: "manual",
    };
    this.offers.unshift(offer);
    return { ...offer };
  }
}
