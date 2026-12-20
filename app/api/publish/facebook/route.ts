import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { readMetaCredentials } from "@/lib/meta/credential-store";

const requestSchema = z.object({ jobId: z.string().min(1) });

export async function POST(request: NextRequest): Promise<NextResponse> {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe o job de publicação." }, { status: 400 });
  }

  try {
    const job = await prisma.publicationJob.findUnique({
      where: { id: parsed.data.jobId },
      include: { offer: true },
    });
    if (!job || job.status !== "PENDING" || job.channel !== "FACEBOOK_PAGE") {
      return NextResponse.json({ error: "A publicação precisa estar aprovada para o Facebook." }, { status: 409 });
    }

    const credentials = await readMetaCredentials();
    const page = credentials?.pages.find((item) => item.id === job.destinationId);
    if (!page) {
      throw new Error("Página do Facebook não conectada.");
    }

    await prisma.publicationJob.update({ where: { id: job.id }, data: { status: "PUBLISHING" } });
    const graphVersion = process.env.META_GRAPH_API_VERSION || "v24.0";
    const response = await fetch(`https://graph.facebook.com/${graphVersion}/${job.destinationId}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `${job.content}\n\n${job.offer.affiliateUrl ?? ""}`.trim(),
        link: job.offer.affiliateUrl,
        access_token: page.accessToken,
      }),
      cache: "no-store",
    });
    const payload = (await response.json()) as { id?: string; error?: { message?: string } };
    if (!response.ok || !payload.id) {
      throw new Error(payload.error?.message || `Meta returned HTTP ${response.status}.`);
    }

    const postUrl = `https://www.facebook.com/${payload.id}`;
    await prisma.$transaction([
      prisma.publicationJob.update({
        where: { id: job.id },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
          externalPostId: payload.id,
          publishedUrl: postUrl,
        },
      }),
      prisma.auditLog.create({
        data: {
          event: "PUBLICATION_SUCCEEDED",
          offerId: job.offerId,
          publicationJobId: job.id,
          details: { channel: "facebook_page", externalPostId: payload.id, publishedUrl: postUrl },
        },
      }),
    ]);
    return NextResponse.json({ externalPostId: payload.id, publishedUrl: postUrl });
  } catch (error) {
    await prisma.publicationJob.update({
      where: { id: parsed.data.jobId },
      data: { status: "FAILED" },
    }).catch(() => undefined);
    await prisma.auditLog.create({
      data: {
        event: "PUBLICATION_FAILED",
        publicationJobId: parsed.data.jobId,
        details: { channel: "facebook_page", error: error instanceof Error ? error.message : "unknown error" },
      },
    }).catch(() => undefined);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha ao publicar no Facebook." },
      { status: 502 },
    );
  }
}
