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
    if (!job || job.status !== "PENDING" || job.channel !== "INSTAGRAM") {
      return NextResponse.json({ error: "A publicação precisa estar aprovada para o Instagram." }, { status: 409 });
    }
    if (!job.offer.imageUrl) {
      throw new Error("O Instagram exige uma URL pública de imagem.");
    }

    const credentials = await readMetaCredentials();
    let instagramId: string | null = null;
    let pageToken: string | null = null;
    for (const page of credentials?.pages ?? []) {
      if (page.instagramBusinessAccount?.id === job.destinationId) {
        instagramId = page.instagramBusinessAccount.id;
        pageToken = page.accessToken;
        break;
      }
    }
    if (!instagramId || !pageToken) {
      throw new Error("Conta profissional do Instagram não conectada.");
    }

    await prisma.publicationJob.update({ where: { id: job.id }, data: { status: "PUBLISHING" } });
    const graphVersion = process.env.META_GRAPH_API_VERSION || "v24.0";
    const graphBase = `https://graph.facebook.com/${graphVersion}/${instagramId}`;
    const containerResponse = await fetch(`${graphBase}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: job.offer.imageUrl,
        caption: `${job.content}\n\n${job.offer.affiliateUrl ?? ""}`.trim(),
        access_token: pageToken,
      }),
      cache: "no-store",
    });
    const container = (await containerResponse.json()) as { id?: string; error?: { message?: string } };
    if (!containerResponse.ok || !container.id) {
      throw new Error(container.error?.message || `Instagram container returned HTTP ${containerResponse.status}.`);
    }

    const publishResponse = await fetch(`${graphBase}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: container.id, access_token: pageToken }),
      cache: "no-store",
    });
    const published = (await publishResponse.json()) as { id?: string; error?: { message?: string } };
    if (!publishResponse.ok || !published.id) {
      throw new Error(published.error?.message || `Instagram publish returned HTTP ${publishResponse.status}.`);
    }

    const postUrl = `https://www.instagram.com/p/${published.id}/`;
    await prisma.$transaction([
      prisma.publicationJob.update({
        where: { id: job.id },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
          externalPostId: published.id,
          publishedUrl: postUrl,
        },
      }),
      prisma.auditLog.create({
        data: {
          event: "PUBLICATION_SUCCEEDED",
          offerId: job.offerId,
          publicationJobId: job.id,
          details: { channel: "instagram", externalPostId: published.id, publishedUrl: postUrl },
        },
      }),
    ]);
    return NextResponse.json({ externalPostId: published.id, publishedUrl: postUrl });
  } catch (error) {
    await prisma.publicationJob.update({
      where: { id: parsed.data.jobId },
      data: { status: "FAILED" },
    }).catch(() => undefined);
    await prisma.auditLog.create({
      data: {
        event: "PUBLICATION_FAILED",
        publicationJobId: parsed.data.jobId,
        details: { channel: "instagram", error: error instanceof Error ? error.message : "unknown error" },
      },
    }).catch(() => undefined);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha ao publicar no Instagram." },
      { status: 502 },
    );
  }
}
