import { NextRequest, NextResponse } from "next/server";
import { rejectPublicDemoWrite } from "@/lib/server/demo-mode";
import { generateCopySuggestion } from "@/lib/ai/copy-generator";
import { copyGenerationRequestSchema } from "@/lib/ai/validation";
import { getOfferById } from "@/lib/products/service";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const readOnlyResponse = rejectPublicDemoWrite();
  if (readOnlyResponse) return readOnlyResponse;

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "Configure OPENAI_API_KEY para gerar sugestões." }, { status: 503 });
  }
  const payload: unknown = await request.json().catch(() => null);
  const parsed = copyGenerationRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe uma oferta válida." }, { status: 400 });
  }

  try {
    const offer = await getOfferById(parsed.data.offerId);
    if (!offer) {
      return NextResponse.json({ error: "A oferta selecionada não existe." }, { status: 404 });
    }
    return NextResponse.json({ suggestion: await generateCopySuggestion(offer) });
  } catch (error) {
    console.error(
      "Unable to generate copy:",
      error instanceof Error ? error.message : "unknown OpenAI error",
    );
    return NextResponse.json(
      { error: "Não foi possível gerar a sugestão. Confira a configuração e tente novamente." },
      { status: 502 },
    );
  }
}
