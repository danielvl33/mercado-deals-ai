import { z } from "zod";

const hashtagPattern = new RegExp("^#[\\p{L}\\p{N}_]+$", "u");

export const copyGenerationRequestSchema = z.object({ offerId: z.string().min(1) });
export const copySuggestionSchema = z.object({
  caption: z.string().trim().min(1).max(1800),
  hashtags: z.array(z.string().regex(hashtagPattern)).max(8),
  creativeBrief: z.string().trim().min(1).max(500),
});
export const copyGenerationResponseSchema = z.object({
  suggestion: copySuggestionSchema,
});
export const copyGenerationErrorSchema = z.object({ error: z.string() });

export type CopySuggestion = z.infer<typeof copySuggestionSchema>;
