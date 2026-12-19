import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import type { MetaCredentials } from "./types";

const encryptedCredentialsSchema = z.object({
  version: z.literal(1),
  iv: z.string(),
  tag: z.string(),
  ciphertext: z.string(),
});
const credentialsSchema = z.object({
  connectedAt: z.string(),
  expiresAt: z.string().nullable(),
  userAccessToken: z.string().min(1),
  pages: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      accessToken: z.string().min(1),
      instagramBusinessAccount: z
        .object({ id: z.string().min(1), username: z.string().nullable() })
        .nullable(),
    }),
  ),
});

function getEncryptionKey(): Buffer {
  const encoded = process.env.META_TOKEN_ENCRYPTION_KEY;
  if (!encoded) {
    throw new Error("Configure META_TOKEN_ENCRYPTION_KEY antes de conectar a Meta.");
  }

  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32 || key.toString("base64") !== encoded) {
    throw new Error("META_TOKEN_ENCRYPTION_KEY deve ser uma chave de 32 bytes codificada em Base64.");
  }
  return key;
}

export function assertMetaEncryptionKey(): void {
  getEncryptionKey();
}

function encryptCredentials(credentials: MetaCredentials): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(credentials), "utf8"),
    cipher.final(),
  ]);
  return JSON.stringify({
    version: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  });
}

export async function saveMetaCredentials(credentials: MetaCredentials): Promise<void> {
  await prisma.metaCredential.upsert({
    where: { id: "primary" },
    create: {
      id: "primary",
      encryptedPayload: encryptCredentials(credentials),
      connectedAt: new Date(credentials.connectedAt),
      expiresAt: credentials.expiresAt ? new Date(credentials.expiresAt) : null,
    },
    update: {
      encryptedPayload: encryptCredentials(credentials),
      connectedAt: new Date(credentials.connectedAt),
      expiresAt: credentials.expiresAt ? new Date(credentials.expiresAt) : null,
    },
  });
}

export async function readMetaCredentials(): Promise<MetaCredentials | null> {
  const record = await prisma.metaCredential.findUnique({ where: { id: "primary" } });
  if (!record) {
    return null;
  }

  const parsedCiphertext = encryptedCredentialsSchema.safeParse(
    JSON.parse(record.encryptedPayload) as unknown,
  );
  if (!parsedCiphertext.success) {
    throw new Error("Stored Meta credentials have an unsupported format.");
  }
  const encrypted = parsedCiphertext.data;
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(encrypted.iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
  const credentials = credentialsSchema.safeParse(JSON.parse(plaintext) as unknown);
  if (!credentials.success) {
    throw new Error("Decrypted Meta credentials have an unsupported format.");
  }
  return credentials.data;
}
