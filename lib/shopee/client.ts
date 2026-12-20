import "server-only";

export type ShopeeLinkResponse = {
  url: string;
};

export async function generateShopeeAffiliateLink(productUrl: string): Promise<string> {
  const endpoint = process.env.SHOPEE_AFFILIATE_LINK_ENDPOINT;
  if (!endpoint) {
    throw new Error("Configure SHOPEE_AFFILIATE_LINK_ENDPOINT após autorizar sua conta Shopee.");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productUrl }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Shopee Affiliate API request failed with HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as Partial<ShopeeLinkResponse>;
  if (!payload.url || !/^https?:\/\//i.test(payload.url)) {
    throw new Error("Shopee Affiliate API returned an invalid link.");
  }
  return payload.url;
}
