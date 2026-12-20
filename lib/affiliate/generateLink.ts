import "server-only";

import { generateShopeeAffiliateLink } from "@/lib/shopee/client";

export type AffiliatePlatform = "mercadolivre" | "shopee";

async function getMercadoLivreAccessToken(): Promise<string> {
  const clientId = process.env.ML_CLIENT_ID;
  const clientSecret = process.env.ML_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Configure ML_CLIENT_ID e ML_CLIENT_SECRET.");
  }

  const response = await fetch("https://api.mercadolibre.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Mercado Livre OAuth request failed with HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error("Mercado Livre OAuth returned no access token.");
  }
  return payload.access_token;
}

async function generateMercadoLivreAffiliateLink(productUrl: string): Promise<string> {
  const endpoint = process.env.ML_AFFILIATE_LINK_ENDPOINT;
  if (!endpoint) {
    throw new Error("Configure ML_AFFILIATE_LINK_ENDPOINT após confirmar o endpoint oficial autorizado.");
  }

  const token = await getMercadoLivreAccessToken();
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ productUrl }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Mercado Livre Affiliate API request failed with HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as { url?: string; affiliateUrl?: string };
  const affiliateUrl = payload.url ?? payload.affiliateUrl;
  if (!affiliateUrl || !/^https?:\/\//i.test(affiliateUrl)) {
    throw new Error("Mercado Livre Affiliate API returned an invalid link.");
  }
  return affiliateUrl;
}

export async function generateAffiliateLink(
  platform: AffiliatePlatform,
  productUrl: string,
): Promise<string> {
  const parsedUrl = new URL(productUrl);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Informe uma URL válida.");
  }

  return platform === "mercadolivre"
    ? generateMercadoLivreAffiliateLink(parsedUrl.toString())
    : generateShopeeAffiliateLink(parsedUrl.toString());
}
