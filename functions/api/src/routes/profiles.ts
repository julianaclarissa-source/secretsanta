import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import {
  drawResults,
  drawRuns,
  groups,
  nicknameHistory,
  profiles,
  reveals,
} from "../db/schema.js";
import type { AppVariables } from "../lib/auth.js";
import { requireUser } from "../lib/auth.js";
import { createNotification } from "../services/notifications.js";

export const profilesRoutes = new Hono<{ Variables: AppVariables }>();

profilesRoutes.use("*", requireUser);

function meOut(user: typeof profiles.$inferSelect) {
  return {
    id: user.id,
    nickname: user.nickname,
    photo_url: user.photoUrl,
    motto: user.motto,
    wishlist: user.wishlist,
    email: user.email,
    phone: user.phone,
    email_verified: user.emailVerified,
    notify_sino: user.notifySino,
    notify_email_digest: user.notifyEmailDigest,
    notify_operational_email: user.notifyOperationalEmail,
    created_at: user.createdAt,
  };
}

profilesRoutes.get("/", async (c) => c.json(meOut(c.get("user"))));

profilesRoutes.patch("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json<{
    nickname?: string;
    photo_url?: string | null;
    motto?: string;
    wishlist?: string;
    phone?: string | null;
    notify_sino?: boolean;
    notify_email_digest?: boolean;
    notify_operational_email?: boolean;
  }>();

  const wishlistChanged =
    body.wishlist !== undefined && body.wishlist !== user.wishlist;
  const patch: Record<string, unknown> = {};

  if (body.nickname !== undefined && body.nickname !== user.nickname) {
    await db.insert(nicknameHistory).values({
      id: crypto.randomUUID(),
      profileId: user.id,
      nickname: user.nickname,
      photoUrl: user.photoUrl,
      createdAt: new Date(),
    });
    patch.nickname = body.nickname;
  }
  if (body.photo_url !== undefined) patch.photoUrl = body.photo_url;
  if (body.motto !== undefined) patch.motto = body.motto;
  if (body.wishlist !== undefined) patch.wishlist = body.wishlist;
  if (body.phone !== undefined) patch.phone = body.phone;
  if (body.notify_sino !== undefined) patch.notifySino = body.notify_sino;
  if (body.notify_email_digest !== undefined) {
    patch.notifyEmailDigest = body.notify_email_digest;
  }
  if (body.notify_operational_email !== undefined) {
    patch.notifyOperationalEmail = body.notify_operational_email;
  }

  if (Object.keys(patch).length) {
    await db.update(profiles).set(patch).where(eq(profiles.id, user.id));
  }

  if (wishlistChanged) {
    const runs = await db.select().from(drawRuns).where(eq(drawRuns.active, true));
    for (const run of runs) {
      const [group] = await db
        .select()
        .from(groups)
        .where(eq(groups.id, run.groupId))
        .limit(1);
      if (!group || group.status !== "drawn") continue;
      const [result] = await db
        .select()
        .from(drawResults)
        .where(
          and(eq(drawResults.drawRunId, run.id), eq(drawResults.receiverId, user.id)),
        )
        .limit(1);
      if (result) {
        await createNotification({
          userId: result.giverId,
          type: "wishlist_changed",
          title: "Atualização na lista de desejos",
          body: "Alguém que você tirou atualizou a lista de desejos.",
          groupId: group.id,
          digestPending: true,
        });
      }
    }
  }

  const [updated] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, user.id))
    .limit(1);
  return c.json(meOut(updated!));
});

profilesRoutes.get("/history", async (c) => {
  const user = c.get("user");
  const nicknames = await db
    .select()
    .from(nicknameHistory)
    .where(eq(nicknameHistory.profileId, user.id))
    .orderBy(desc(nicknameHistory.createdAt));
  const revealRows = await db
    .select()
    .from(reveals)
    .where(eq(reveals.profileId, user.id));
  return c.json({
    usuario_desde: user.createdAt,
    nicknames: nicknames.map((n) => ({
      nickname: n.nickname,
      photo_url: n.photoUrl,
      at: n.createdAt,
    })),
    reveals: revealRows.map((r) => ({
      group_id: r.groupId,
      first_revealed_at: r.firstRevealedAt,
    })),
  });
});
