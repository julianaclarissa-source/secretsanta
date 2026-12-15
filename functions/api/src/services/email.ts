import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { emailDeliveryLogs, type Profile } from "../db/schema.js";
import { getAppEnv } from "../lib/env.js";

export async function sendEmail(input: {
  toEmail: string;
  subject: string;
  html: string;
  text?: string;
  template: string;
  userId?: string | null;
  headers?: Record<string, string>;
}) {
  const env = getAppEnv();
  const id = crypto.randomUUID();
  await db.insert(emailDeliveryLogs).values({
    id,
    userId: input.userId ?? null,
    toEmail: input.toEmail,
    subject: input.subject,
    template: input.template,
    status: "queued",
    createdAt: new Date(),
  });

  if (!env.resendApiKey || env.appEnv === "test" || env.appEnv === "development") {
    await db
      .update(emailDeliveryLogs)
      .set({ status: "simulated" })
      .where(eq(emailDeliveryLogs.id, id));
    console.info(
      `Email simulated to=${input.toEmail} subject=${input.subject} template=${input.template}`,
    );
    return;
  }

  try {
    const payload: Record<string, unknown> = {
      from: env.emailFrom,
      to: [input.toEmail],
      subject: input.subject,
      html: input.html,
    };
    if (input.text) payload.text = input.text;
    if (input.headers) payload.headers = input.headers;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error("Resend error", res.status, body.slice(0, 500));
    }
    await db
      .update(emailDeliveryLogs)
      .set({ status: res.ok ? "sent" : "failed" })
      .where(eq(emailDeliveryLogs.id, id));
  } catch (err) {
    console.error("Failed to send email", err);
    await db
      .update(emailDeliveryLogs)
      .set({ status: "failed" })
      .where(eq(emailDeliveryLogs.id, id));
  }
}

export async function notifyOperational(
  profile: Profile,
  input: { subject: string; html: string; template: string },
) {
  if (!profile.notifyOperationalEmail) return;
  await sendEmail({
    toEmail: profile.email,
    subject: input.subject,
    html: input.html,
    template: input.template,
    userId: profile.id,
  });
}

export async function sendVerificationEmail(input: {
  toEmail: string;
  nickname: string;
  verifyUrl: string;
  userId: string;
}) {
  const env = getAppEnv();
  if (env.appEnv === "development" || env.appEnv === "test" || !env.resendApiKey) {
    console.info(`Verification link for ${input.toEmail}: ${input.verifyUrl}`);
  }
  const name = input.nickname || "olá";
  const text = [
    `Olá ${name},`,
    "",
    "Confirme seu e-mail para ativar a conta no Amigo Secreto (Los Amigos Discretos):",
    input.verifyUrl,
    "",
    "O link expira em 24 horas. Se você não criou esta conta, ignore esta mensagem.",
  ].join("\n");
  await sendEmail({
    toEmail: input.toEmail,
    subject: "Confirme seu e-mail no Amigo Secreto",
    text,
    html: `
      <p>Olá ${name},</p>
      <p>Confirme seu e-mail para ativar a conta no Amigo Secreto.</p>
      <p><a href="${input.verifyUrl}">Confirmar e-mail</a></p>
      <p style="color:#666;font-size:13px">Se o botão não funcionar, abra este link:<br/>${input.verifyUrl}</p>
      <p style="color:#666;font-size:13px">O link expira em 24 horas. Se você não criou esta conta, ignore esta mensagem.</p>
    `,
    template: "email_verification",
    userId: input.userId,
    headers: {
      "List-Unsubscribe": `<${env.frontendUrl.replace(/\/$/, "")}/login>`,
    },
  });
}

const DIGEST_SUBJECT = "Você tem novidades no seu Amigo Secreto";

export async function sendDailyDigest(profile: Profile, itemsHtml: string) {
  if (!profile.notifyEmailDigest) return;
  await sendEmail({
    toEmail: profile.email,
    subject: DIGEST_SUBJECT,
    html: `<p>Olá ${profile.nickname || ""}!</p>${itemsHtml}<p><a href='#'>Gerenciar notificações</a></p>`,
    template: "daily_digest",
    userId: profile.id,
  });
}
