import { NextRequest, NextResponse } from "next/server";
import { approvePublication } from "@/lib/publications/service";

export async function POST(
  _request: NextRequest,
  context: { params: { id: string } },
): Promise<NextResponse> {
  try {
    return NextResponse.json(await approvePublication(context.params.id));
  } catch (error) {
    if (error instanceof Error && /não existe|precisa de revisão/.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error(
      "Unable to approve publication:",
      error instanceof Error ? error.message : "unknown database error",
    );
    const status = process.env.DATABASE_URL ? 500 : 503;
    return NextResponse.json(
      { error: "Não foi possível registrar a revisão." },
      { status },
    );
  }
}
