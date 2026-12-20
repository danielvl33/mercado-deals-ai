import { NextResponse } from "next/server";
import { readMetaCredentials } from "@/lib/meta/credential-store";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  let meta = false;
  let facebook = false;
  let instagram = false;

  if (process.env.DATABASE_URL && process.env.META_TOKEN_ENCRYPTION_KEY) {
    try {
      const credentials = await readMetaCredentials();
      meta = Boolean(credentials);
      facebook = Boolean(credentials?.pages.length);
      instagram = Boolean(credentials?.pages.some((page) => page.instagramBusinessAccount));
    } catch {
      meta = false;
    }
  }

  return NextResponse.json({
    meta,
    facebook,
    instagram,
    whatsapp: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN),
    telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    mercadolivre: Boolean(process.env.ML_CLIENT_ID && process.env.ML_CLIENT_SECRET && process.env.ML_AFFILIATE_LINK_ENDPOINT),
    shopee: Boolean(process.env.SHOPEE_PARTNER_ID && process.env.SHOPEE_PARTNER_KEY && process.env.SHOPEE_AFFILIATE_LINK_ENDPOINT),
  });
}
