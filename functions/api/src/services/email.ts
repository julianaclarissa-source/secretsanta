import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { emailDeliveryLogs, type Profile } from "../db/schema.js";
import { getAppEnv } from "../lib/env.js";

export async function sendEmail(input: {
  toEmail: string;
  subject: string;
  html: string;
  template: string;
  userId?: string | null;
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
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [input.toEmail],
        subject: input.subject,
        html: input.html,
      }),
    });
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
