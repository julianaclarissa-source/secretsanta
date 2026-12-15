import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { maxRestrictions } from "../draw/algorithm.js";
import { db } from "../db/index.js";
import {
  drawExclusions,
  drawResults,
  drawRuns,
  groupEventLog,
  groupMembers,
  groups,
  invites,
  profiles,
} from "../db/schema.js";
import type { AppVariables } from "../lib/auth.js";
import { requireUser } from "../lib/auth.js";
import { HttpError } from "../lib/errors.js";
import { parseInviteBlob } from "../services/invites.js";
import { createNotification, logEvent } from "../services/notifications.js";
import * as groupSvc from "../services/groups.js";

export const groupsRoutes = new Hono<{ Variables: AppVariables }>();

groupsRoutes.use("*", requireUser);

groupsRoutes.get("/", async (c) => {
  return c.json(await groupSvc.listMyGroups(c.get("user")));
});

groupsRoutes.post("/", async (c) => {
  const body = await c.req.json<{
    name: string;
    delivery_at?: string | null;
    draw_at?: string | null;
    reveal_mode?: string;
    cover_url?: string | null;
  }>();
  if (!body.name || body.name.length < 2 || body.name.length > 120) {
    throw new HttpError(400, "Nome inválido");
  }
  const g = await groupSvc.createGroup(c.get("user"), body);
  return c.json(groupSvc.groupDict(g, { myRole: "admin", myStatus: "accepted" }));
});

groupsRoutes.post("/accept", async (c) => {
  const body = await c.req.json<{ token?: string | null; invite_code?: string | null }>();
  const g = await groupSvc.acceptInvite(c.get("user"), body);
  return c.json(groupSvc.groupDict(g, { myRole: "member", myStatus: "accepted" }));
});

groupsRoutes.post("/:groupId/clone", async (c) => {
  const groupId = c.req.param("groupId");
  const user = c.get("user");
  await groupSvc.requireMembership(groupId, user);
  const [source] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!source) throw new HttpError(404, "Grupo não encontrado");
  const body = await c.req.json<{
    name: string;
    delivery_at?: string | null;
    draw_at?: string | null;
  }>();
  const g = await groupSvc.cloneGroup(source, user, body);
  return c.json(groupSvc.groupDict(g, { myRole: "admin", myStatus: "accepted" }));
});

groupsRoutes.get("/:groupId", async (c) => {
  const groupId = c.req.param("groupId");
  const m = await groupSvc.requireMembership(groupId, c.get("user"));
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g) throw new HttpError(404, "Grupo não encontrado");
  return c.json(groupSvc.groupDict(g, { myRole: m.role, myStatus: m.status }));
});

groupsRoutes.patch("/:groupId", async (c) => {
  const groupId = c.req.param("groupId");
  const { group: g, membership: m } = await groupSvc.requireAdmin(groupId, c.get("user"));
  const body = await c.req.json<{
    name?: string;
    delivery_at?: string | null;
    draw_at?: string | null;
    reveal_mode?: string;
    cover_url?: string | null;
    exclude_pairs_from_group_id?: string | null;
  }>();
  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) patch.name = body.name;
  if (body.cover_url !== undefined) patch.coverUrl = body.cover_url;
  if (body.draw_at !== undefined) {
    if (g.status === "drawn") {
      throw new HttpError(400, "Data do sorteio não pode ser alterada após o sorteio");
    }
    patch.drawAt = body.draw_at ? new Date(body.draw_at) : null;
  }
  if (body.delivery_at !== undefined) {
    patch.deliveryAt = body.delivery_at ? new Date(body.delivery_at) : null;
  }
  if (body.reveal_mode === "scratch" || body.reveal_mode === "face") {
    patch.revealMode = body.reveal_mode;
  }
  if (body.exclude_pairs_from_group_id !== undefined) {
    patch.excludePairsFromGroupId = body.exclude_pairs_from_group_id;
  }
  if (Object.keys(patch).length) {
    await db.update(groups).set(patch).where(eq(groups.id, groupId));
  }
  const [updated] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  return c.json(groupSvc.groupDict(updated!, { myRole: m.role, myStatus: m.status }));
});

groupsRoutes.get("/:groupId/members", async (c) => {
  const groupId = c.req.param("groupId");
  const m = await groupSvc.requireMembership(groupId, c.get("user"));
  const isAdmin = m.role === "admin";
  const rows = await db
    .select({ member: groupMembers, profile: profiles })
    .from(groupMembers)
    .innerJoin(profiles, eq(groupMembers.profileId, profiles.id))
    .where(eq(groupMembers.groupId, groupId));
  rows.sort((a, b) =>
    (a.profile.nickname || "").localeCompare(b.profile.nickname || "", "pt", {
      sensitivity: "base",
    }),
  );
  return c.json(
    rows.map(({ member, profile }) => {
      const wl = groupSvc.memberWishlistText({ ...member, profile });
      return {
        id: member.id,
        profile: groupSvc.publicProfile(profile, wl),
        role: member.role,
        status: member.status,
        assisted_confirm: member.assistedConfirm,
        email: isAdmin ? profile.email : null,
        phone: isAdmin ? profile.phone : null,
        wishlist: wl,
      };
    }),
  );
});

groupsRoutes.delete("/:groupId/members/:memberProfileId", async (c) => {
  const { group } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  await groupSvc.removeMember(group, c.get("user"), c.req.param("memberProfileId"));
  return c.json({ detail: "Participante removido" });
});

groupsRoutes.get("/:groupId/my-wishlist", async (c) => {
  const groupId = c.req.param("groupId");
  const user = c.get("user");
  const m = await groupSvc.requireMembership(groupId, user);
  const raw = m.wishlist?.trim() || "";
  let items: Array<{ text: string; url: string; note: string }> = [];
  if (raw.startsWith("[")) {
    try {
      items = JSON.parse(raw);
    } catch {
      items = raw
        .split("\n")
        .filter((l) => l.trim())
        .map((text) => ({ text, url: "", note: "" }));
    }
  } else if (raw) {
    items = raw
      .split("\n")
      .filter((l) => l.trim())
      .map((text) => ({ text, url: "", note: "" }));
  } else if (user.wishlist) {
    items = user.wishlist
      .split("\n")
      .filter((l) => l.trim())
      .map((text) => ({ text, url: "", note: "" }));
  }
  return c.json({ group_id: groupId, items });
});

groupsRoutes.put("/:groupId/my-wishlist", async (c) => {
  const groupId = c.req.param("groupId");
  const user = c.get("user");
  const m = await groupSvc.requireMembership(groupId, user);
  const body = await c.req.json<{
    items: Array<{ text?: string; url?: string; note?: string }>;
  }>();
  const cleaned = (body.items || [])
    .map((it) => ({
      text: (it.text || "").trim(),
      url: (it.url || "").trim(),
      note: (it.note || "").trim(),
    }))
    .filter((it) => it.text || it.url);
  await db
    .update(groupMembers)
    .set({ wishlist: JSON.stringify(cleaned) })
    .where(eq(groupMembers.id, m.id));
  await db
    .update(profiles)
    .set({
      wishlist: cleaned
        .map((it) => (it.url ? `${it.text} ${it.url}`.trim() : it.text))
        .join("\n"),
    })
    .where(eq(profiles.id, user.id));

  const runs = await db
    .select()
    .from(drawRuns)
    .where(and(eq(drawRuns.active, true), eq(drawRuns.groupId, groupId)));
  for (const run of runs) {
    const [g] = await db.select().from(groups).where(eq(groups.id, run.groupId)).limit(1);
    if (!g || g.status !== "drawn") continue;
    const [result] = await db
      .select()
      .from(drawResults)
      .where(and(eq(drawResults.drawRunId, run.id), eq(drawResults.receiverId, user.id)))
      .limit(1);
    if (result) {
      await createNotification({
        userId: result.giverId,
        type: "wishlist_changed",
        title: "Atualização na lista de desejos",
        body: "Alguém que você tirou atualizou a lista de desejos.",
        groupId: g.id,
        digestPending: true,
      });
    }
  }
  return c.json({ group_id: groupId, items: cleaned });
});

groupsRoutes.post("/:groupId/invites/validate", async (c) => {
  await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{ raw_text: string }>();
  return c.json(parseInviteBlob(body.raw_text || ""));
});

groupsRoutes.post("/:groupId/invites", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{ emails?: string[]; phones?: string[] }>();
  const created = await groupSvc.createInvitesForTargets(
    g,
    c.get("user"),
    body.emails || [],
    body.phones || [],
  );
  return c.json(
    created.map((i) => ({
      id: i.id,
      email: i.email,
      phone: i.phone,
      status: i.status,
      token: i.token,
      sent_at: i.sentAt,
      accepted_at: i.acceptedAt,
    })),
  );
});

groupsRoutes.get("/:groupId/invites", async (c) => {
  await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const rows = await db
    .select()
    .from(invites)
    .where(eq(invites.groupId, c.req.param("groupId")));
  return c.json(
    rows.map((i) => ({
      id: i.id,
      email: i.email,
      phone: i.phone,
      status: i.status,
      token: i.token,
      sent_at: i.sentAt,
      accepted_at: i.acceptedAt,
    })),
  );
});

groupsRoutes.get("/:groupId/exclusions", async (c) => {
  await groupSvc.requireMembership(c.req.param("groupId"), c.get("user"));
  const edges = await db
    .select()
    .from(drawExclusions)
    .where(eq(drawExclusions.groupId, c.req.param("groupId")));
  const by = new Map<string, typeof edges>();
  for (const e of edges) {
    const list = by.get(e.restrictionId) || [];
    list.push(e);
    by.set(e.restrictionId, list);
  }
  return c.json(
    [...by.entries()].map(([rid, es]) => ({
      restriction_id: rid,
      person_a_id: es[0].giverId,
      person_b_id: es[0].forbiddenReceiverId,
      mutual: es.length === 2,
      edges: es.map((e) => [e.giverId, e.forbiddenReceiverId]),
    })),
  );
});

groupsRoutes.post("/:groupId/exclusions", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{
    person_a_id: string;
    person_b_id: string;
    mutual?: boolean;
  }>();
  const r = await groupSvc.addExclusion(
    g,
    c.get("user"),
    body.person_a_id,
    body.person_b_id,
    body.mutual !== false,
  );
  return c.json({
    restriction_id: r.restrictionId,
    person_a_id: body.person_a_id,
    person_b_id: body.person_b_id,
    mutual: body.mutual !== false,
    edges: r.edges.map((e) => [...e]),
  });
});

groupsRoutes.delete("/:groupId/exclusions/:restrictionId", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  if (g.status === "drawn") throw new HttpError(400, "Cancele o sorteio antes");
  await db
    .delete(drawExclusions)
    .where(
      and(
        eq(drawExclusions.groupId, c.req.param("groupId")),
        eq(drawExclusions.restrictionId, c.req.param("restrictionId")),
      ),
    );
  return c.json({ detail: "Restrição removida" });
});

groupsRoutes.get("/:groupId/exclusion-quota", async (c) => {
  const groupId = c.req.param("groupId");
  await groupSvc.requireMembership(groupId, c.get("user"));
  const accepted = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, "accepted")));
  const restrictions = await groupSvc.loadRestrictions(groupId);
  return c.json({
    participants: accepted.length,
    max_restrictions: maxRestrictions(accepted.length),
    used: restrictions.length,
  });
});

groupsRoutes.post("/:groupId/draw", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{ drop_pending?: boolean | null }>().catch(() => ({}));
  const run = await groupSvc.runDraw(
    g,
    c.get("user"),
    (body as { drop_pending?: boolean | null }).drop_pending ?? null,
  );
  return c.json({ draw_run_id: run.id, status: "drawn" });
});

groupsRoutes.post("/:groupId/draw/cancel", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{ justification?: string | null }>().catch(() => ({}));
  await groupSvc.cancelDraw(
    g,
    c.get("user"),
    (body as { justification?: string }).justification,
  );
  return c.json({ detail: "Sorteio cancelado" });
});

groupsRoutes.post("/:groupId/cancel", async (c) => {
  const { group: g } = await groupSvc.requireAdmin(c.req.param("groupId"), c.get("user"));
  const body = await c.req.json<{ justification?: string | null }>().catch(() => ({}));
  await groupSvc.deleteGroup(
    g,
    c.get("user"),
    (body as { justification?: string }).justification,
  );
  return c.json({ detail: "Grupo cancelado" });
});

groupsRoutes.post("/:groupId/members/:memberProfileId/assisted-confirm", async (c) => {
  const groupId = c.req.param("groupId");
  const memberProfileId = c.req.param("memberProfileId");
  await groupSvc.requireAdmin(groupId, c.get("user"));
  const [m] = await db
    .select()
    .from(groupMembers)
    .where(
      and(eq(groupMembers.groupId, groupId), eq(groupMembers.profileId, memberProfileId)),
    )
    .limit(1);
  if (!m) throw new HttpError(404, "Membro não encontrado");
  await db
    .update(groupMembers)
    .set({ status: "accepted", assistedConfirm: true, joinedAt: new Date() })
    .where(eq(groupMembers.id, m.id));
  await logEvent({
    groupId,
    eventType: "assisted_confirm",
    actorId: c.get("user").id,
    details: memberProfileId,
  });
  return c.json({ detail: "Participante confirmado pelo admin" });
});

groupsRoutes.get("/:groupId/my-assignment", async (c) => {
  const groupId = c.req.param("groupId");
  await groupSvc.requireMembership(groupId, c.get("user"));
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g) throw new HttpError(404, "Grupo não encontrado");
  return c.json(await groupSvc.myAssignment(g, c.get("user")));
});

groupsRoutes.post("/:groupId/my-assignment/reveal", async (c) => {
  const groupId = c.req.param("groupId");
  await groupSvc.requireMembership(groupId, c.get("user"));
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g) throw new HttpError(404, "Grupo não encontrado");
  await groupSvc.recordReveal(g, c.get("user"));
  return c.json(await groupSvc.myAssignment(g, c.get("user")));
});

groupsRoutes.get("/:groupId/admin/assisted-reveal/:memberProfileId", async (c) => {
  const groupId = c.req.param("groupId");
  const memberProfileId = c.req.param("memberProfileId");
  const { group: g } = await groupSvc.requireAdmin(groupId, c.get("user"));
  const [m] = await db
    .select()
    .from(groupMembers)
    .where(
      and(eq(groupMembers.groupId, groupId), eq(groupMembers.profileId, memberProfileId)),
    )
    .limit(1);
  if (!m || !m.assistedConfirm) {
    throw new HttpError(
      403,
      "Revelação assistida só para participantes confirmados offline",
    );
  }
  const [target] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, memberProfileId))
    .limit(1);
  if (!target) throw new HttpError(404, "Participante não encontrado");
  await logEvent({
    groupId,
    eventType: "assisted_reveal",
    actorId: c.get("user").id,
    details: memberProfileId,
  });
  return c.json(await groupSvc.myAssignment(g, target));
});

groupsRoutes.get("/:groupId/pair-map", async (c) => {
  const groupId = c.req.param("groupId");
  await groupSvc.requireMembership(groupId, c.get("user"));
  const [g] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!g) throw new HttpError(404, "Grupo não encontrado");
  return c.json(await groupSvc.pairMap(g));
});

groupsRoutes.get("/:groupId/events", async (c) => {
  const groupId = c.req.param("groupId");
  await groupSvc.requireAdmin(groupId, c.get("user"));
  const rows = await db
    .select()
    .from(groupEventLog)
    .where(eq(groupEventLog.groupId, groupId))
    .orderBy(desc(groupEventLog.createdAt));
  return c.json(
    rows.map((r) => ({
      id: r.id,
      event_type: r.eventType,
      details: r.details,
      actor_id: r.actorId,
      created_at: r.createdAt,
      group_id: r.groupId,
    })),
  );
});
