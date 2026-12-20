import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateAffiliateLink } from "@/lib/affiliate/generateLink";

const requestSchema = z.object({
  platform: z.enum(["mercadolivre", "shopee"]),
  productUrl: z.string().url(),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const payload: unknown = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe plataforma e URL válidas." }, { status: 400 });
  }

  try {
    const affiliateUrl = await generateAffiliateLink(parsed.data.platform, parsed.data.productUrl);
    return NextResponse.json({ affiliateUrl });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível gerar o link.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
