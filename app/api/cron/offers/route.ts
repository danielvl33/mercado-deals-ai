import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

const feedOfferSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(1).max(80).default("Importado"),
  price: z.coerce.number().positive(),
  oldPrice: z.coerce.number().positive().nullable().optional(),
  commission: z.coerce.number().nullable().optional(),
  sourceUrl: z.string().url(),
  affiliateUrl: z.string().url().nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
});
const feedSchema = z.object({ offers: z.array(feedOfferSchema).max(500) });

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (process.env.CRON_SECRET) {
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Cron não autorizado." }, { status: 401 });
    }
  }
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Configure DATABASE_URL." }, { status: 503 });
  }
  if (!process.env.OFFICIAL_OFFER_FEED_URL) {
    return NextResponse.json({ error: "Configure OFFICIAL_OFFER_FEED_URL com uma fonte oficial autorizada." }, { status: 503 });
  }

  const response = await fetch(process.env.OFFICIAL_OFFER_FEED_URL, { cache: "no-store" });
  if (!response.ok) {
    return NextResponse.json({ error: `Fonte oficial respondeu HTTP ${response.status}.` }, { status: 502 });
  }
  const parsed = feedSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Resposta da fonte oficial não corresponde ao formato esperado." }, { status: 502 });
  }

  let imported = 0;
  for (const offer of parsed.data.offers) {
    await prisma.offer.upsert({
      where: { sourceUrl: offer.sourceUrl },
      create: {
        name: offer.name,
        category: offer.category,
        price: offer.price,
        oldPrice: offer.oldPrice ?? null,
        commission: offer.commission ?? null,
        status: "READY",
        sourceUrl: offer.sourceUrl,
        affiliateUrl: offer.affiliateUrl ?? null,
        imageUrl: offer.imageUrl ?? null,
        source: "OFFICIAL",
      },
      update: {
        name: offer.name,
        category: offer.category,
        price: offer.price,
        oldPrice: offer.oldPrice ?? null,
        commission: offer.commission ?? null,
        affiliateUrl: offer.affiliateUrl ?? null,
        imageUrl: offer.imageUrl ?? null,
      },
    });
    imported += 1;
  }
  return NextResponse.json({ imported });
}
