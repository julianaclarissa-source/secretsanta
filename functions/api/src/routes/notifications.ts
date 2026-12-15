import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { notifications, profiles } from "../db/schema.js";
import type { AppVariables } from "../lib/auth.js";
import { requireUser } from "../lib/auth.js";
import { requireJobOrTrigger } from "../lib/jobAuth.js";
import { sendDailyDigest } from "../services/email.js";

export const notificationsRoutes = new Hono<{ Variables: AppVariables }>();

notificationsRoutes.get("/", requireUser, async (c) => {
  const user = c.get("user");
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(100);
  return c.json(
    rows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      group_id: n.groupId,
      read: n.read,
      digest_pending: n.digestPending,
      created_at: n.createdAt,
    })),
  );
});

notificationsRoutes.post("/:notificationId/read", requireUser, async (c) => {
  const user = c.get("user");
  const [n] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, c.req.param("notificationId")))
    .limit(1);
  if (n && n.userId === user.id) {
    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, n.id));
  }
  return c.json({ detail: "ok" });
});

notificationsRoutes.post("/mark-all-read", requireUser, async (c) => {
  const user = c.get("user");
  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), eq(notifications.read, false)));
  for (const n of rows) {
    await db.update(notifications).set({ read: true }).where(eq(notifications.id, n.id));
  }
  return c.json({ detail: "ok" });
});

export async function runDailyDigestJob(): Promise<number> {
  const pending = await db
    .select()
    .from(notifications)
    .where(eq(notifications.digestPending, true));
  const byUser = new Map<string, typeof pending>();
  for (const n of pending) {
    const list = byUser.get(n.userId) || [];
    list.push(n);
    byUser.set(n.userId, list);
  }
  let sent = 0;
  for (const [userId, items] of byUser) {
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);
    if (!profile) continue;
    const lis = items.map((i) => `<li>${i.title}</li>`).join("");
    await sendDailyDigest(profile, `<ul>${lis}</ul>`);
    for (const i of items) {
      await db
        .update(notifications)
        .set({ digestPending: false })
        .where(eq(notifications.id, i.id));
    }
    sent += 1;
  }
  return sent;
}

notificationsRoutes.post("/run-daily-digest", async (c) => {
  await requireJobOrTrigger(c);
  const sent = await runDailyDigestJob();
  return c.json({ detail: `digests=${sent}` });
});
