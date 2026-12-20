import "server-only";

import { NextResponse } from "next/server";

export const isPublicReadOnlyDemo = process.env.NEXT_PUBLIC_READ_ONLY_DEMO === "true";

export function rejectPublicDemoWrite(): NextResponse | null {
  if (!isPublicReadOnlyDemo) return null;

  return NextResponse.json(
    { error: "Este demo público está disponível somente para leitura." },
    { status: 403 },
  );
}
