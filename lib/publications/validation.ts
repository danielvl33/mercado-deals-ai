import { z } from "zod";

export const publicationRequestSchema = z.object({
  offerId: z.string().min(1),
  channel: z.enum(["instagram", "facebook_page"]),
  destinationId: z.string().min(1, "Selecione uma conta conectada."),
  programApproved: z.boolean().refine(Boolean, "Confirme que o canal está aprovado no programa."),
  content: z.string().trim().min(1, "Revise e informe o texto da publicação.").max(5000),
});

export const publicationJobSchema = z.object({
  id: z.string(),
  offerId: z.string(),
  offerName: z.string(),
  destinationId: z.string(),
  channel: z.enum(["instagram", "facebook_page"]),
  status: z.enum(["needs_review", "approved", "pending", "publishing", "published", "failed"]),
  content: z.string(),
  createdAt: z.string(),
});
export const publicationJobsSchema = z.array(publicationJobSchema);
export const publicationErrorSchema = z.object({ error: z.string() });

export type PublicationRequest = z.infer<typeof publicationRequestSchema>;
