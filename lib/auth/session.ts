import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

const cookieName = "mda_admin_session";
const sessionLifetimeSeconds = 12 * 60 * 60;

export function getAdminSessionCookieName(): string {
  return cookieName;
}

export function verifyAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;

  const supplied = Buffer.from(password);
  const expectedBuffer = Buffer.from(expected);
  return supplied.length === expectedBuffer.length &&
    timingSafeEqual(supplied, expectedBuffer);
}

export function createAdminSession(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("Configure ADMIN_SESSION_SECRET.");
  }
  const expiresAt = Math.floor(Date.now() / 1000) + sessionLifetimeSeconds;
  const payload = `admin:${expiresAt}`;
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyAdminSession(value: string | undefined): boolean {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || !value) return false;
  const separator = value.lastIndexOf(".");
  if (separator < 0) return false;
  const payload = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (suppliedBuffer.length !== expectedBuffer.length ||
      !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    return false;
  }
  const expiresAt = Number(payload.split(":")[1]);
  return payload.startsWith("admin:") &&
    Number.isFinite(expiresAt) &&
    expiresAt > Math.floor(Date.now() / 1000);
}
