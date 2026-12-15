import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const digest = pbkdf2Sync(password, salt, 120_000, 32, "sha256");
  return `pbkdf2_sha256$120000$${salt}$${digest.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.startsWith("pbkdf2_sha256$")) return false;
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  const salt = parts[2];
  const hexdigest = parts[3];
  if (!Number.isFinite(iterations) || !salt || !hexdigest) return false;
  const digest = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const a = Buffer.from(digest.toString("hex"), "utf8");
  const b = Buffer.from(hexdigest, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** unused helper kept for potential future migration checks */
export function sha256Hex(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}
