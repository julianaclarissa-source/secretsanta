import { eq } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { SignJWT, jwtVerify } from "jose";
import { db } from "../db/index.js";
import { profiles, type Profile } from "../db/schema.js";
import { getAppEnv } from "./env.js";
import { HttpError } from "./errors.js";

export type AuthUser = Profile;

export type AppVariables = {
  user: AuthUser;
};

function secretKey() {
  const { jwtSecret } = getAppEnv();
  if (!jwtSecret) throw new HttpError(500, "JWT_SECRET não configurado");
  return new TextEncoder().encode(jwtSecret);
}

export async function createAccessToken(userId: string, email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    email,
    aud: "authenticated",
    role: "authenticated",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt(now)
    .setExpirationTime(now + 60 * 60 * 24 * 14)
    .sign(secretKey());
}

async function decodeJwt(token: string): Promise<Record<string, unknown>> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
    });
    return payload as Record<string, unknown>;
  } catch {
    throw new HttpError(401, "Token inválido");
  }
}

export async function resolveUser(authHeader: string | undefined): Promise<AuthUser> {
  if (!authHeader?.toLowerCase().startsWith("bearer ")) {
    throw new HttpError(401, "Não autenticado");
  }
  const token = authHeader.slice(7).trim();
  const env = getAppEnv();

  if (env.allowTestAuth && token.startsWith("test:")) {
    const userId = token.slice("test:".length);
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
    if (!profile) throw new HttpError(401, "Usuário de teste não encontrado");
    return profile;
  }

  const payload = await decodeJwt(token);
  const sub = payload.sub as string | undefined;
  const email = payload.email as string | undefined;
  if (!sub) throw new HttpError(401, "Token sem subject");

  const [profile] = await db.select().from(profiles).where(eq(profiles.id, sub)).limit(1);
  if (profile) return profile;

  if (!email) throw new HttpError(401, "Perfil não encontrado");
  const created = {
    id: sub,
    email,
    nickname: email.split("@")[0] || "Participante",
    passwordHash: null,
    photoUrl: null,
    motto: "",
    wishlist: "",
    phone: null,
    emailVerified: true,
    notifySino: true,
    notifyEmailDigest: true,
    notifyOperationalEmail: true,
    createdAt: new Date(),
  };
  await db.insert(profiles).values(created);
  return created as AuthUser;
}

export const requireUser: MiddlewareHandler<{ Variables: AppVariables }> = async (c, next) => {
  const user = await resolveUser(c.req.header("authorization"));
  c.set("user", user);
  await next();
};

export async function optionalUser(c: Context): Promise<AuthUser | null> {
  try {
    return await resolveUser(c.req.header("authorization"));
  } catch {
    return null;
  }
}

export function requireJobSecret(c: Context): void {
  const env = getAppEnv();
  const secret = c.req.header("x-job-secret");
  if (!secret || secret !== env.jobSecret) {
    throw new HttpError(403, "Invalid or missing job secret");
  }
}
