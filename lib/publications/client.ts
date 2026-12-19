import { z } from "zod";
import type { PublicationJob } from "./types";
import {
  publicationErrorSchema,
  publicationJobSchema,
  publicationJobsSchema,
  publicationRequestSchema,
  type PublicationRequest,
} from "./validation";

const enqueueResultSchema = z.object({
  job: publicationJobSchema,
  duplicate: z.boolean(),
});

export async function listPublicationJobs(): Promise<PublicationJob[]> {
  const response = await fetch("/api/publications", { cache: "no-store" });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = publicationErrorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível carregar a fila.");
  }
  const parsed = publicationJobsSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("A resposta da fila está em formato inválido.");
  }
  return parsed.data;
}

export async function enqueuePublication(
  input: PublicationRequest,
): Promise<{ job: PublicationJob; duplicate: boolean }> {
  const request = publicationRequestSchema.parse(input);
  const response = await fetch("/api/publications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = publicationErrorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível enfileirar.");
  }
  const parsed = enqueueResultSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("A resposta da fila está em formato inválido.");
  }
  return parsed.data;
}

export async function approvePublication(id: string): Promise<PublicationJob> {
  const response = await fetch(`/api/publications/${encodeURIComponent(id)}/approve`, {
    method: "POST",
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = publicationErrorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível aprovar.");
  }
  const parsed = publicationJobSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("A resposta da revisão está em formato inválido.");
  }
  return parsed.data;
}
