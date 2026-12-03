import { z } from 'zod';

export const questionSchema = z.string().trim().min(1).max(2_000);

export const ingestDocumentSchema = z.object({
  /** Express's default JSON body limit is 100 kB, so larger documents get a 413 first. */
  text: z.string().trim().min(1).max(100_000),
  documentId: z.string().trim().min(1).max(200).optional(),
});
export type IngestDocumentBody = z.infer<typeof ingestDocumentSchema>;
