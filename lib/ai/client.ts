import type { CopySuggestion } from "./validation";
import {
  copyGenerationErrorSchema,
  copyGenerationRequestSchema,
  copyGenerationResponseSchema,
} from "./validation";

export async function generateCopy(offerId: string): Promise<CopySuggestion> {
  const request = copyGenerationRequestSchema.parse({ offerId });
  const response = await fetch("/api/copy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = copyGenerationErrorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível gerar a sugestão.");
  }
  const parsed = copyGenerationResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("A resposta do gerador está em formato inválido.");
  }
  return parsed.data.suggestion;
}
