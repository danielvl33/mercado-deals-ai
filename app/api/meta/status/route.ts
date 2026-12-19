import { NextResponse } from "next/server";
import { assertMetaEncryptionKey, readMetaCredentials } from "@/lib/meta/credential-store";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "Configure DATABASE_URL e META_TOKEN_ENCRYPTION_KEY para consultar a conexão Meta." },
        { status: 503 },
      );
    }
    assertMetaEncryptionKey();
    const credentials = await readMetaCredentials();
    const expired = credentials?.expiresAt
      ? new Date(credentials.expiresAt).getTime() <= Date.now()
      : false;
    return NextResponse.json({
      connected: Boolean(credentials) && !expired,
      pages:
        credentials?.pages.map((page) => ({
          id: page.id,
          name: page.name,
          instagramBusinessAccount: page.instagramBusinessAccount,
        })) ?? [],
    });
  } catch (error) {
    console.error(
      "Unable to load Meta connection status:",
      error instanceof Error ? error.message : "unknown database error",
    );
    return NextResponse.json(
      { error: "Configure DATABASE_URL e META_TOKEN_ENCRYPTION_KEY para consultar a conexão." },
      { status: 503 },
    );
  }
}
