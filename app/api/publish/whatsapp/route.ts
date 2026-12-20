import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";

const requestSchema = z.object({
  offerId: z.string().min(1),
  to: z.string().trim().regex(/^\d{8,15}$/),
  recipientConsent: z.literal(true),
  text: z.string().trim().min(1).max(4096),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Informe o número, o texto e confirme o consentimento do destinatário." },
      { status: 400 },
    );
  }

  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) {
    return NextResponse.json(
      { error: "Configure WHATSAPP_PHONE_NUMBER_ID e WHATSAPP_ACCESS_TOKEN na Vercel." },
      { status: 503 },
    );
  }

  try {
    const offer = await prisma.offer.findUnique({ where: { id: parsed.data.offerId } });
    if (!offer) {
      return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
    }
    if (!offer.affiliateUrl) {
      return NextResponse.json(
        { error: "A oferta precisa de um link afiliado oficial antes do envio." },
        { status: 409 },
      );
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
          recipient_type: "individual",
          to: parsed.data.to,
          type: "text",
          text: {
            body: `${parsed.data.text}\n\n${offer.affiliateUrl}`,
            preview_url: true,
          },
        }),
        cache: "no-store",
      },
    );
    const payload = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!response.ok || !payload.messages?.[0]?.id) {
      throw new Error(payload.error?.message || `WhatsApp API returned HTTP ${response.status}.`);
    }

    await prisma.auditLog.create({
      data: {
        event: "WHATSAPP_MESSAGE_SENT",
        offerId: offer.id,
        details: {
          destinationMasked: `***${parsed.data.to.slice(-4)}`,
          messageId: payload.messages[0].id,
          recipientConsent: true,
        },
      },
    });

    return NextResponse.json({ messageId: payload.messages[0].id });
  } catch (error) {
    await prisma.auditLog.create({
      data: {
        event: "WHATSAPP_MESSAGE_FAILED",
        offerId: parsed.data.offerId,
        details: {
          error: error instanceof Error ? error.message : "unknown error",
          destinationMasked: `***${parsed.data.to.slice(-4)}`,
        },
      },
    }).catch(() => undefined);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha ao enviar pelo WhatsApp." },
      { status: 502 },
    );
  }
}
