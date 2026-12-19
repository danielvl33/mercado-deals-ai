import { z } from "zod";
import { metaConnectionSummarySchema } from "./validation";

const errorSchema = z.object({ error: z.string() });

export async function getMetaConnectionSummary() {
  const response = await fetch("/api/meta/status", { cache: "no-store" });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const error = errorSchema.safeParse(payload);
    throw new Error(error.success ? error.data.error : "Não foi possível verificar a conexão Meta.");
  }
  const summary = metaConnectionSummarySchema.safeParse(payload);
  if (!summary.success) {
    throw new Error("A resposta do status Meta está em formato inválido.");
  }
  return summary.data;
}
