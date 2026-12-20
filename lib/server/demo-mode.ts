import "server-only";

import { NextResponse } from "next/server";

export const isPublicReadOnlyDemo = process.env.NODE_ENV === "production";

export function rejectPublicDemoWrite(): NextResponse | null {
  if (!isPublicReadOnlyDemo) return null;

  return NextResponse.json(
    { error: "Este demo público está disponível somente para leitura." },
    { status: 403 },
  );
}
