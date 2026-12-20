import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createAdminSession,
  getAdminSessionCookieName,
  verifyAdminPassword,
} from "@/lib/auth/session";

const loginSchema = z.object({ password: z.string().min(1).max(256) });

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET) {
    return NextResponse.json(
      { error: "Configure ADMIN_PASSWORD e ADMIN_SESSION_SECRET na Vercel." },
      { status: 503 },
    );
  }
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe a senha administrativa." }, { status: 400 });
  }
  if (!verifyAdminPassword(parsed.data.password)) {
    return NextResponse.json({ error: "Senha inválida." }, { status: 401 });
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(getAdminSessionCookieName(), createAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  return response;
}
