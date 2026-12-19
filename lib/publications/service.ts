import "server-only";

import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { readMetaCredentials } from "@/lib/meta/credential-store";
import type { PublicationChannel, PublicationJob, PublicationStatus } from "./types";
import { publicationRequestSchema, type PublicationRequest } from "./validation";

const databaseChannel: Record<PublicationChannel, "INSTAGRAM" | "FACEBOOK_PAGE"> = {
  instagram: "INSTAGRAM",
  facebook_page: "FACEBOOK_PAGE",
};
const applicationStatus: Record<
  "NEEDS_REVIEW" | "APPROVED" | "PENDING" | "PUBLISHING" | "PUBLISHED" | "FAILED",
  PublicationStatus
> = {
  NEEDS_REVIEW: "needs_review",
  APPROVED: "approved",
  PENDING: "pending",
  PUBLISHING: "publishing",
  PUBLISHED: "published",
  FAILED: "failed",
};

function requireDatabase(): void {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured for the publication queue.");
  }
}

function toApplicationJob(record: {
  id: string;
  offerId: string;
  destinationId: string;
  channel: "INSTAGRAM" | "FACEBOOK_PAGE";
  status: keyof typeof applicationStatus;
  content: string;
  createdAt: Date;
  offer: { name: string };
}): PublicationJob {
  return {
    id: record.id,
    offerId: record.offerId,
    offerName: record.offer.name,
    destinationId: record.destinationId,
    channel: record.channel === "INSTAGRAM" ? "instagram" : "facebook_page",
    status: applicationStatus[record.status],
    content: record.content,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function listPublicationJobs(): Promise<PublicationJob[]> {
  requireDatabase();
  const jobs = await prisma.publicationJob.findMany({
    include: { offer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return jobs.map(toApplicationJob);
}

export async function enqueuePublication(input: PublicationRequest): Promise<{
  job: PublicationJob;
  duplicate: boolean;
}> {
  requireDatabase();
  const request = publicationRequestSchema.parse(input);
  const credentials = await readMetaCredentials();
  const destinationIsConnected =
    request.channel === "instagram"
      ? credentials?.pages.some((page) => page.instagramBusinessAccount?.id === request.destinationId)
      : credentials?.pages.some((page) => page.id === request.destinationId);
  if (!destinationIsConnected) {
    throw new Error("Conecte uma conta Meta elegível antes de enfileirar neste canal.");
  }
  const dedupeKey = createHash("sha256")
    .update(`${request.offerId}:${request.channel}`)
    .digest("hex");

  try {
    const job = await prisma.$transaction(async (transaction) => {
      const offer = await transaction.offer.findUnique({ where: { id: request.offerId } });
      if (!offer) {
        throw new Error("A oferta selecionada não existe.");
      }
      if (!offer.affiliateUrl || !/^https?:\/\//i.test(offer.affiliateUrl)) {
        throw new Error("Informe um link de afiliado validado antes de enfileirar.");
      }

      const created = await transaction.publicationJob.create({
        data: {
          offerId: offer.id,
          channel: databaseChannel[request.channel],
          destinationId: request.destinationId,
          status: "NEEDS_REVIEW",
          dedupeKey,
          content: request.content,
        },
        include: { offer: { select: { name: true } } },
      });
      await transaction.auditLog.create({
        data: {
          event: "PUBLICATION_QUEUED_FOR_REVIEW",
          offerId: offer.id,
          publicationJobId: created.id,
          details: {
            channel: request.channel,
            destinationId: request.destinationId,
            programApprovedByOperator: request.programApproved,
            status: "needs_review",
          },
        },
      });
      return created;
    });
    return { job: toApplicationJob(job), duplicate: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await prisma.publicationJob.findUnique({
        where: { dedupeKey },
        include: { offer: { select: { name: true } } },
      });
      if (existing) {
        await prisma.auditLog.create({
          data: {
            event: "PUBLICATION_DUPLICATE_BLOCKED",
            offerId: request.offerId,
            publicationJobId: existing.id,
            details: { channel: request.channel },
          },
        });
        return { job: toApplicationJob(existing), duplicate: true };
      }
    }
    throw error;
  }
}

export async function approvePublication(id: string): Promise<PublicationJob> {
  requireDatabase();
  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.publicationJob.findUnique({
      where: { id },
      include: { offer: { select: { name: true } } },
    });
    if (!existing) {
      throw new Error("A publicação selecionada não existe.");
    }
    if (existing.status !== "NEEDS_REVIEW" || !existing.content.trim()) {
      throw new Error("A publicação precisa de revisão e texto antes da aprovação.");
    }

    const updated = await transaction.publicationJob.update({
      where: { id },
      data: { status: "PENDING", reviewedAt: new Date() },
      include: { offer: { select: { name: true } } },
    });
    await transaction.auditLog.create({
      data: {
        event: "HUMAN_REVIEW_APPROVED",
        offerId: existing.offerId,
        publicationJobId: existing.id,
        details: { channel: existing.channel, status: "pending" },
      },
    });
    return toApplicationJob(updated);
  });
}
