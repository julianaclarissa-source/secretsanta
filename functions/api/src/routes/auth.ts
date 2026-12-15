import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { profiles } from "../db/schema.js";
import { createAccessToken } from "../lib/auth.js";
import { getAppEnv } from "../lib/env.js";
import { HttpError } from "../lib/errors.js";
import { hashPassword, verifyPassword } from "../lib/passwords.js";

export const authRoutes = new Hono();

authRoutes.get("/providers", (c) => {
  const env = getAppEnv();
  return c.json({
    email_password: true,
    google: false,
    facebook: false,
    demo: env.seedEnabled,
    supabase_configured: false,
  });
});

authRoutes.post("/register", async (c) => {
  const body = await c.req.json<{
    email: string;
    password: string;
    nickname?: string | null;
  }>();
  const email = (body.email || "").toLowerCase().trim();
  const password = body.password || "";
  if (!email.includes("@") || password.length < 6) {
    throw new HttpError(400, "Dados inválidos");
  }
  const [existing] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);
  if (existing) throw new HttpError(400, "Já existe uma conta com este e-mail");

  const nickname =
    (body.nickname || email.split("@")[0] || "").trim() || "Participante";
  const id = crypto.randomUUID();
  await db.insert(profiles).values({
    id,
    email,
    nickname,
    passwordHash: hashPassword(password),
    photoUrl: null,
    motto: "",
    wishlist: "",
    phone: null,
    notifySino: true,
    notifyEmailDigest: true,
    notifyOperationalEmail: true,
    createdAt: new Date(),
  });
  const access_token = await createAccessToken(id, email);
  return c.json({
    access_token,
    token_type: "bearer",
    user_id: id,
    email,
    nickname,
  });
});

authRoutes.post("/login", async (c) => {
  const body = await c.req.json<{ email: string; password: string }>();
  const email = (body.email || "").toLowerCase().trim();
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);
  if (!profile || !verifyPassword(body.password || "", profile.passwordHash)) {
    throw new HttpError(401, "E-mail ou senha incorretos");
  }
  const access_token = await createAccessToken(profile.id, profile.email);
  return c.json({
    access_token,
    token_type: "bearer",
    user_id: profile.id,
    email: profile.email,
    nickname: profile.nickname,
  });
});
