import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { rejectPublicDemoWrite } from "@/lib/server/demo-mode";
import { completeMetaConnection } from "@/lib/meta/oauth";

const stateCookie = "meta_oauth_state";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/meta/callback",
};

function redirectToDashboard(request: NextRequest, status: string): NextResponse {
  const response = NextResponse.redirect(new URL(`/?meta=${status}`, request.url));
  response.cookies.set(stateCookie, "", { ...cookieOptions, maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const readOnlyResponse = rejectPublicDemoWrite();
  if (readOnlyResponse) return readOnlyResponse;

  const params = request.nextUrl.searchParams;
  if (params.has("error")) {
    return redirectToDashboard(request, "denied");
  }

  const code = params.get("code");
  const state = params.get("state");
  const expectedState = request.cookies.get(stateCookie)?.value;
  if (
    !code ||
    !state ||
    !expectedState ||
    Buffer.byteLength(state) !== Buffer.byteLength(expectedState) ||
    !timingSafeEqual(Buffer.from(state), Buffer.from(expectedState))
  ) {
    return redirectToDashboard(request, "invalid_state");
  }

  try {
    const status = await completeMetaConnection(code);
    return redirectToDashboard(request, status);
  } catch (error) {
    console.error(
      "Meta OAuth callback failed:",
      error instanceof Error ? error.message : "unknown provider error",
    );
    return redirectToDashboard(request, "error");
  }
}
