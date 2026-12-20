import { NextRequest, NextResponse } from "next/server";
import { rejectPublicDemoWrite } from "@/lib/server/demo-mode";
import { createOffer, listOffers } from "@/lib/products/service";
import { productInputSchema } from "@/lib/products/validation";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    return NextResponse.json({
      offers: await listOffers(),
      source: process.env.DATABASE_URL ? "postgres" : "mock",
    });
  } catch (error) {
    console.error(
      "Unable to load offers:",
      error instanceof Error ? error.message : "unknown database error",
    );
    return NextResponse.json({ error: "Não foi possível carregar as ofertas." }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const readOnlyResponse = rejectPublicDemoWrite();
  if (readOnlyResponse) return readOnlyResponse;

  const payload: unknown = await request.json().catch(() => null);
  const parsed = productInputSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Confira os dados da oferta." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await createOffer(parsed.data), { status: 201 });
  } catch (error) {
    console.error(
      "Unable to save offer:",
      error instanceof Error ? error.message : "unknown database error",
    );
    return NextResponse.json({ error: "Não foi possível salvar a oferta." }, { status: 500 });
  }
}
