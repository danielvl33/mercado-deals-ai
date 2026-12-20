import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { rejectPublicDemoWrite } from "@/lib/server/demo-mode";
import { assertMetaEncryptionKey } from "@/lib/meta/credential-store";
import { getMetaAuthorizationUrl } from "@/lib/meta/oauth";

const stateCookie = "meta_oauth_state";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const readOnlyResponse = rejectPublicDemoWrite();
  if (readOnlyResponse) return readOnlyResponse;

  try {
    if (!process.env.DATABASE_URL) {
      throw new Error("Configure DATABASE_URL antes de conectar a Meta.");
    }
    assertMetaEncryptionKey();
    const state = randomBytes(32).toString("base64url");
    const response = NextResponse.redirect(getMetaAuthorizationUrl(state));
    response.cookies.set(stateCookie, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/meta/callback",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    console.error(
      "Unable to start Meta OAuth:",
      error instanceof Error ? error.message : "unknown configuration error",
    );
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Configure as variáveis do app Meta antes de iniciar o OAuth.",
      },
      { status: 503 },
    );
  }
}
