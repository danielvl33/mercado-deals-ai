export type OfferStatus = "Pronta" | "Rascunho" | "Pausada" | "Enfileirada" | "Publicada";

export type OfferOrigin = "mock" | "manual" | "official";

export type Offer = {
  id: string;
  name: string;
  category: string;
  price: number;
  oldPrice: number | null;
  commission: number | null;
  status: OfferStatus;
  sourceUrl: string;
  affiliateUrl: string | null;
  imageUrl: string | null;
  source: OfferOrigin;
};
