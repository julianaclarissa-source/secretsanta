import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { profiles } from "../db/schema.js";
import { createAccessToken } from "../lib/auth.js";
import { getAppEnv } from "../lib/env.js";
import { HttpError } from "../lib/errors.js";
import { hashPassword, verifyPassword } from "../lib/passwords.js";
import {
  issueVerificationEmail,
  verifyEmailToken,
} from "../services/emailVerification.js";

export const authRoutes = new Hono();

/** Email clients open this link; we verify then redirect into the SPA with a JWT in the hash. */
authRoutes.get("/verify-email", async (c) => {
  const env = getAppEnv();
  const frontend = env.frontendUrl.replace(/\/$/, "");
  const token = c.req.query("token") || "";
  try {
    const profile = await verifyEmailToken(token);
    const access_token = await createAccessToken(profile.id, profile.email);
    // Land on `/` (always served) — deep links like /verificar-email can 404 on Vercel without SPA rewrites.
    const dest = `${frontend}/#access_token=${encodeURIComponent(access_token)}`;
    return c.redirect(dest, 302);
  } catch (err) {
    const msg =
      err instanceof HttpError
        ? typeof err.detail === "string"
          ? err.detail
          : "Não foi possível confirmar o e-mail."
        : "Não foi possível confirmar o e-mail.";
    const dest = `${frontend}/?verify_error=${encodeURIComponent(msg)}`;
    return c.redirect(dest, 302);
  }
});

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
  const row = {
    id,
    email,
    nickname,
    passwordHash: hashPassword(password),
    photoUrl: null as string | null,
    motto: "",
    wishlist: "",
    phone: null as string | null,
    emailVerified: false,
    notifySino: true,
    notifyEmailDigest: true,
    notifyOperationalEmail: true,
    createdAt: new Date(),
  };
  await db.insert(profiles).values(row);
  await issueVerificationEmail(row as typeof profiles.$inferSelect);

  return c.json({
    needs_verification: true,
    email,
    message:
      "Conta criada. Confirme o e-mail que enviamos para ativar o acesso.",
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
  if (!profile.emailVerified) {
    throw new HttpError(403, {
      code: "email_not_verified",
      message:
        "Confirme seu e-mail antes de entrar. Você pode reenviar o link de verificação.",
      email: profile.email,
    });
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

authRoutes.post("/verify-email", async (c) => {
  const body = await c.req.json<{ token?: string }>().catch(() => ({ token: "" }));
  const profile = await verifyEmailToken(body.token || "");
  const access_token = await createAccessToken(profile.id, profile.email);
  return c.json({
    access_token,
    token_type: "bearer",
    user_id: profile.id,
    email: profile.email,
    nickname: profile.nickname,
  });
});

authRoutes.post("/resend-verification", async (c) => {
  const body = await c.req.json<{ email?: string }>();
  const email = (body.email || "").toLowerCase().trim();
  if (!email.includes("@")) throw new HttpError(400, "E-mail inválido");

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  // Same response whether or not the account exists (avoid enumeration).
  if (profile && !profile.emailVerified) {
    await issueVerificationEmail(profile);
  }

  return c.json({
    ok: true,
    message:
      "Se existir uma conta pendente neste e-mail, enviamos um novo link de confirmação.",
  });
});
