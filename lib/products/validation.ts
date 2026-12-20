import { z } from "zod";

export const productInputSchema = z.object({
  name: z.string().trim().min(2, "Informe ao menos 2 caracteres para o produto.").max(160),
  sourceUrl: z
    .string()
    .trim()
    .min(1, "Informe o link original.")
    .max(2048)
    .url("Informe um link válido.")
    .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
      message: "O link deve começar com http:// ou https://.",
    }),
  affiliateUrl: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .max(2048)
      .url("Informe um link de afiliado válido.")
      .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
        message: "O link de afiliado deve começar com http:// ou https://.",
      })
      .optional(),
  ),
  imageUrl: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .max(2048)
      .url("Informe uma URL válida para a imagem.")
      .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), {
        message: "A imagem deve usar http:// ou https://.",
      })
      .optional(),
  ),
  price: z.coerce.number().finite().positive("O preço deve ser maior que zero."),
  category: z.string().trim().min(1).max(80).default("Importado"),
});

export const offerSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  price: z.number(),
  oldPrice: z.number().nullable(),
  commission: z.number().nullable(),
  status: z.enum(["Pronta", "Rascunho", "Pausada", "Enfileirada", "Publicada"]),
  sourceUrl: z.string(),
  affiliateUrl: z.string().nullable(),
  imageUrl: z.string().nullable(),
  source: z.enum(["mock", "manual", "official"]),
});
export const offersSchema = z.array(offerSchema);
export const offersResponseSchema = z.object({
  offers: offersSchema,
  source: z.enum(["mock", "postgres"]),
});

export type ProductInput = z.infer<typeof productInputSchema>;
