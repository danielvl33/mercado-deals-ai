import { NextRequest, NextResponse } from "next/server";
import { rejectPublicDemoWrite } from "@/lib/server/demo-mode";
import { enqueuePublication, listPublicationJobs } from "@/lib/publications/service";
import { publicationRequestSchema } from "@/lib/publications/validation";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    return NextResponse.json(await listPublicationJobs());
  } catch (error) {
    console.error(
      "Unable to load publication queue:",
      error instanceof Error ? error.message : "unknown database error",
    );
    const status = process.env.DATABASE_URL ? 500 : 503;
    return NextResponse.json(
      { error: "Configure DATABASE_URL para usar a fila persistente." },
      { status },
    );
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const readOnlyResponse = rejectPublicDemoWrite();
  if (readOnlyResponse) return readOnlyResponse;

  const payload: unknown = await request.json().catch(() => null);
  const parsed = publicationRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Confira os dados da publicação." },
      { status: 400 },
    );
  }

  try {
    const result = await enqueuePublication(parsed.data);
    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "A oferta selecionada não existe.") {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof Error && error.message === "Conecte uma conta Meta elegível antes de enfileirar neste canal.") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof Error && error.message === "Informe um link de afiliado validado antes de enfileirar.") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error(
      "Unable to enqueue publication:",
      error instanceof Error ? error.message : "unknown database error",
    );
    const status = process.env.DATABASE_URL ? 500 : 503;
    return NextResponse.json(
      { error: "Não foi possível enfileirar a publicação." },
      { status },
    );
  }
}
