import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { emailVerificationTokens, profiles, type Profile } from "../db/schema.js";
import { getAppEnv } from "../lib/env.js";
import { HttpError } from "../lib/errors.js";
import { sendVerificationEmail } from "./email.js";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function newToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function issueVerificationEmail(profile: Profile): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await db.insert(emailVerificationTokens).values({
    id: crypto.randomUUID(),
    profileId: profile.id,
    token,
    expiresAt,
    usedAt: null,
    createdAt: new Date(),
  });
  const env = getAppEnv();
  // Link hits the API (not the SPA) so confirmation works even if Vercel deep-links 404.
  const verifyUrl = `${env.apiPublicUrl.replace(/\/$/, "")}/api/auth/verify-email?token=${token}`;
  await sendVerificationEmail({
    toEmail: profile.email,
    nickname: profile.nickname,
    verifyUrl,
    userId: profile.id,
  });
}

export async function verifyEmailToken(token: string): Promise<Profile> {
  const raw = (token || "").trim();
  if (!raw) throw new HttpError(400, "Token inválido");

  const [row] = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.token, raw),
        isNull(emailVerificationTokens.usedAt),
      ),
    )
    .limit(1);

  if (!row) throw new HttpError(400, "Link de verificação inválido ou já usado");
  if (row.expiresAt.getTime() < Date.now()) {
    throw new HttpError(400, "Link de verificação expirado. Solicite um novo.");
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, row.profileId))
    .limit(1);
  if (!profile) throw new HttpError(404, "Conta não encontrada");

  await db
    .update(emailVerificationTokens)
    .set({ usedAt: new Date() })
    .where(eq(emailVerificationTokens.id, row.id));
  await db
    .update(profiles)
    .set({ emailVerified: true })
    .where(eq(profiles.id, profile.id));

  return { ...profile, emailVerified: true };
}
