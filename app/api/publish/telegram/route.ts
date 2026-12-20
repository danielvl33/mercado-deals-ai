import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  chatId: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1).max(4096),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe o texto da mensagem." }, { status: 400 });
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = parsed.data.chatId || process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    return NextResponse.json({ error: "Configure TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID." }, { status: 503 });
  }

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: parsed.data.text, disable_web_page_preview: false }),
    cache: "no-store",
  });
  const payload = (await response.json()) as { ok?: boolean; result?: { message_id?: number }; description?: string };
  if (!response.ok || !payload.ok) {
    return NextResponse.json(
      { error: payload.description || `Telegram API returned HTTP ${response.status}.` },
      { status: 502 },
    );
  }
  return NextResponse.json({ messageId: payload.result?.message_id });
}
