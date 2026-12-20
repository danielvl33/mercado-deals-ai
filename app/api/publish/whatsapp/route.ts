import { NextRequest, NextResponse } from "next/server";
export async function POST(request: NextRequest): Promise<NextResponse> {
  void request;
  return NextResponse.json(
    { error: "WhatsApp não está suportado por este fluxo de ofertas afiliadas." },
    { status: 403 },
  );
}
