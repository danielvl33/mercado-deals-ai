import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  to: z.string().trim().regex(/^\d{8,15}$/),
  text: z.string().trim().min(1).max(4096),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe destinatário e texto válidos." }, { status: 400 });
  }
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) {
    return NextResponse.json({ error: "Configure as credenciais oficiais do WhatsApp Business." }, { status: 503 });
  }

  const graphVersion = process.env.META_GRAPH_API_VERSION || "v24.0";
  const response = await fetch(
    `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: parsed.data.to,
        type: "text",
        text: { body: parsed.data.text, preview_url: true },
      }),
      cache: "no-store",
    },
  );
  const payload = (await response.json()) as { messages?: Array<{ id?: string }>; error?: { message?: string } };
  if (!response.ok || !payload.messages?.[0]?.id) {
    return NextResponse.json(
      { error: payload.error?.message || `WhatsApp API returned HTTP ${response.status}.` },
      { status: 502 },
    );
  }
  return NextResponse.json({ messageId: payload.messages[0].id });
}
