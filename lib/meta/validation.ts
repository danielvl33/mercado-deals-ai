import { z } from "zod";

export const metaConnectionSummarySchema = z.object({
  connected: z.boolean(),
  pages: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      instagramBusinessAccount: z
        .object({ id: z.string(), username: z.string().nullable() })
        .nullable(),
    }),
  ),
});

export type MetaConnectionSummary = z.infer<typeof metaConnectionSummarySchema>;
