import { and, eq, inArray, ne } from "drizzle-orm";
import {
  drawDerangement,
  maxRestrictions,
  type Restriction,
  validateDrawConfig,
} from "../draw/algorithm.js";
import { db } from "../db/index.js";
import {
  drawExclusions,
  drawResults,
  drawRuns,
  groupMembers,
  groups,
  invites,
  profiles,
  reveals,
  type Group,
  type GroupMember,
  type Profile,
} from "../db/schema.js";
import { getAppEnv } from "../lib/env.js";
import { HttpError } from "../lib/errors.js";
import { notifyOperational } from "./email.js";
import { newInviteCode, newInviteToken } from "./invites.js";
import { createNotification, logEvent } from "./notifications.js";

export async function requireMembership(
  groupId: string,
  user: Profile,
): Promise<GroupMember> {
  const [m] = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, groupId),
        eq(groupMembers.profileId, user.id),
        inArray(groupMembers.status, ["accepted", "invited"]),
      ),
    )
    .limit(1);
  if (!m) throw new HttpError(403, "Você não participa deste grupo");
  return m;
}

export async function requireAdmin(
  groupId: string,
  user: Profile,
): Promise<{ group: Group; membership: GroupMember }> {
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) throw new HttpError(404, "Grupo não encontrado");
  const membership = await requireMembership(groupId, user);
  if (membership.role !== "admin" && group.adminId !== user.id) {
    throw new HttpError(403, "Apenas o admin do grupo");
  }
  return { group, membership };
}

export function publicProfile(
  p: Profile | undefined | null,
  wishlistOverride?: string | null,
) {
  if (!p) {
    return { id: "", nickname: "", photo_url: null, motto: "", wishlist: "" };
  }
  return {
    id: p.id,
    nickname: p.nickname,
    photo_url: p.photoUrl,
    motto: p.motto,
    wishlist:
      wishlistOverride !== undefined && wishlistOverride !== null
        ? wishlistOverride
        : p.wishlist || "",
  };
}

export function memberWishlistText(
  member: GroupMember & { profile?: Profile | null },
): string {
  if (member.wishlist?.trim()) return member.wishlist;
  return member.profile?.wishlist || "";
}

export function groupDict(
  g: Group,
  opts?: { myRole?: string | null; myStatus?: string | null },
) {
  return {
    id: g.id,
    name: g.name,
    cover_url: g.coverUrl,
    invite_code: g.inviteCode,
    draw_at: g.drawAt,
    delivery_at: g.deliveryAt,
    reveal_mode: g.revealMode,
    status: g.status,
    admin_id: g.adminId,
    my_role: opts?.myRole ?? null,
    my_status: opts?.myStatus ?? null,
    created_at: g.createdAt,
  };
}

export async function createGroup(
  admin: Profile,
  data: {
    name: string;
    cover_url?: string | null;
    draw_at?: string | Date | null;
    delivery_at?: string | Date | null;
    reveal_mode?: string;
  },
): Promise<Group> {
  const id = crypto.randomUUID();
  const revealMode =
    data.reveal_mode === "face" || data.reveal_mode === "scratch"
      ? data.reveal_mode
      : "scratch";
  const groupRow = {
    id,
    name: data.name,
    coverUrl: data.cover_url ?? null,
    inviteCode: newInviteCode(),
    drawAt: data.draw_at ? new Date(data.draw_at) : null,
    deliveryAt: data.delivery_at ? new Date(data.delivery_at) : null,
    revealMode,
    status: "active",
    adminId: admin.id,
    excludePairsFromGroupId: null,
    createdAt: new Date(),
  };
  await db.insert(groups).values(groupRow);
  await db.insert(groupMembers).values({
    id: crypto.randomUUID(),
    groupId: id,
    profileId: admin.id,
    role: "admin",
    status: "accepted",
    assistedConfirm: false,
    wishlist: "",
    joinedAt: new Date(),
    createdAt: new Date(),
  });
  await logEvent({ groupId: id, eventType: "group_created", actorId: admin.id });
  return groupRow as Group;
}

export async function cloneGroup(
  source: Group,
  admin: Profile,
  opts: { name: string; draw_at?: string | Date | null; delivery_at?: string | Date | null },
): Promise<Group> {
  const id = crypto.randomUUID();
  const groupRow = {
    id,
    name: opts.name.trim() || `Cópia de ${source.name}`,
    coverUrl: source.coverUrl,
    inviteCode: newInviteCode(),
    drawAt: opts.draw_at ? new Date(opts.draw_at) : null,
    deliveryAt: opts.delivery_at ? new Date(opts.delivery_at) : null,
    revealMode: source.revealMode,
    status: "active",
    adminId: admin.id,
    excludePairsFromGroupId: source.id,
    createdAt: new Date(),
  };
  await db.insert(groups).values(groupRow);
  await db.insert(groupMembers).values({
    id: crypto.randomUUID(),
    groupId: id,
    profileId: admin.id,
    role: "admin",
    status: "accepted",
    assistedConfirm: false,
    wishlist: "",
    joinedAt: new Date(),
    createdAt: new Date(),
  });

  const members = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, source.id),
        inArray(groupMembers.status, ["accepted", "invited"]),
        ne(groupMembers.profileId, admin.id),
      ),
    );
  for (const m of members) {
    await db.insert(groupMembers).values({
      id: crypto.randomUUID(),
      groupId: id,
      profileId: m.profileId,
      role: "member",
      status: "invited",
      assistedConfirm: false,
      wishlist: "",
      joinedAt: null,
      createdAt: new Date(),
    });
  }

  const edges = await db
    .select()
    .from(drawExclusions)
    .where(eq(drawExclusions.groupId, source.id));
  const byRid = new Map<string, typeof edges>();
  for (const e of edges) {
    const list = byRid.get(e.restrictionId) || [];
    list.push(e);
    byRid.set(e.restrictionId, list);
  }
  const memberIds = new Set([admin.id, ...members.map((m) => m.profileId)]);
  for (const oldEdges of byRid.values()) {
    const a = oldEdges[0].giverId;
    const b = oldEdges[0].forbiddenReceiverId;
    if (!memberIds.has(a) || !memberIds.has(b)) continue;
    const rid = crypto.randomUUID();
    for (const e of oldEdges) {
      if (memberIds.has(e.giverId) && memberIds.has(e.forbiddenReceiverId)) {
        await db.insert(drawExclusions).values({
          id: crypto.randomUUID(),
          groupId: id,
          giverId: e.giverId,
          forbiddenReceiverId: e.forbiddenReceiverId,
          restrictionId: rid,
          createdAt: new Date(),
        });
      }
    }
  }

  await logEvent({
    groupId: id,
    eventType: "group_cloned",
    actorId: admin.id,
    details: source.id,
  });
  return groupRow as Group;
}

export async function listMyGroups(user: Profile) {
  const rows = await db
    .select({ member: groupMembers, group: groups })
    .from(groupMembers)
    .innerJoin(groups, eq(groupMembers.groupId, groups.id))
    .where(and(eq(groupMembers.profileId, user.id), ne(groupMembers.status, "removed")));

  const out = rows.map(({ member, group }) =>
    groupDict(group, { myRole: member.role, myStatus: member.status }),
  );
  out.sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return tb - ta;
  });
  return out;
}

export async function loadRestrictions(groupId: string): Promise<Restriction[]> {
  const edges = await db
    .select()
    .from(drawExclusions)
    .where(eq(drawExclusions.groupId, groupId));
  const byId = new Map<string, Array<[string, string]>>();
  for (const e of edges) {
    const list = byId.get(e.restrictionId) || [];
    list.push([e.giverId, e.forbiddenReceiverId]);
    byId.set(e.restrictionId, list);
  }
  return [...byId.entries()].map(([restrictionId, es]) => ({
    restrictionId,
    edges: es,
  }));
}

export async function addExclusion(
  group: Group,
  admin: Profile,
  personA: string,
  personB: string,
  mutual: boolean,
): Promise<Restriction> {
  if (group.status === "drawn") {
    throw new HttpError(400, "Cancele o sorteio antes de alterar restrições");
  }
  if (personA === personB) throw new HttpError(400, "Restrição inválida");

  const members = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.status, "accepted")));
  const ids = new Set(members.map((m) => m.profileId));
  if (!ids.has(personA) || !ids.has(personB)) {
    throw new HttpError(400, "Ambos devem ser participantes aceitos");
  }

  const existing = await loadRestrictions(group.id);
  const n = ids.size;
  if (existing.length >= maxRestrictions(n)) {
    throw new HttpError(
      400,
      `Limite de ${maxRestrictions(n)} restrições atingido (floor(n/4))`,
    );
  }

  const rid = crypto.randomUUID();
  const edges: Array<[string, string]> = [[personA, personB]];
  if (mutual) edges.push([personB, personA]);
  const candidate: Restriction = { restrictionId: rid, edges };
  const errors = validateDrawConfig([...ids], [...existing, candidate]);
  const hard = errors.filter((e) =>
    ["quota_exceeded", "per_person_exceeded", "no_options", "unsatisfiable"].includes(
      e.code,
    ),
  );
  if (hard.length) {
    throw new HttpError(400, hard[0].message, { "X-Error-Code": hard[0].code });
  }

  for (const [g, r] of edges) {
    await db.insert(drawExclusions).values({
      id: crypto.randomUUID(),
      groupId: group.id,
      giverId: g,
      forbiddenReceiverId: r,
      restrictionId: rid,
      createdAt: new Date(),
    });
  }
  await logEvent({
    groupId: group.id,
    eventType: "exclusion_added",
    actorId: admin.id,
    details: rid,
  });
  return candidate;
}

export async function runDraw(
  group: Group,
  admin: Profile,
  dropPending: boolean | null | undefined,
) {
  if (group.status === "drawn") {
    throw new HttpError(400, "Já existe sorteio ativo; cancele para refazer");
  }

  const pending = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.status, "invited")));

  if (pending.length && dropPending == null) {
    throw new HttpError(409, {
      code: "pending_members",
      message: "Há convites pendentes. Exclua-os ou confirme-os antes do sorteio.",
      pending_ids: pending.map((m) => m.profileId),
    });
  }

  if (pending.length && dropPending) {
    for (const m of pending) {
      await db
        .update(groupMembers)
        .set({ status: "not_confirmed" })
        .where(eq(groupMembers.id, m.id));
      await createNotification({
        userId: m.profileId,
        type: "removed_not_confirmed",
        title: "Você não participou do sorteio",
        body: "Não participou do sorteio — usuário não confirmado",
        groupId: group.id,
      });
      const [profile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, m.profileId))
        .limit(1);
      if (profile) {
        await notifyOperational(profile, {
          subject: "Remoção do sorteio — não confirmado",
          html: "<p>Você foi removido do sorteio por falta de confirmação.</p>",
          template: "removed_pending",
        });
      }
    }
  }

  const accepted = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.status, "accepted")));
  const participants = accepted.map((m) => m.profileId);
  const restrictions = await loadRestrictions(group.id);

  const extra: Array<[string, string]> = [];
  if (group.excludePairsFromGroupId) {
    const [prevRun] = await db
      .select()
      .from(drawRuns)
      .where(
        and(
          eq(drawRuns.groupId, group.excludePairsFromGroupId),
          eq(drawRuns.active, true),
        ),
      )
      .limit(1);
    if (prevRun) {
      const rows = await db
        .select()
        .from(drawResults)
        .where(eq(drawResults.drawRunId, prevRun.id));
      for (const row of rows) extra.push([row.giverId, row.receiverId]);
    }
  }

  const errors = validateDrawConfig(participants, restrictions, extra);
  if (errors.length) throw new HttpError(400, errors[0].message);

  let mapping: Record<string, string>;
  try {
    mapping = drawDerangement(participants, restrictions, { extraEdges: extra });
  } catch (err) {
    throw new HttpError(409, err instanceof Error ? err.message : String(err));
  }

  const runId = crypto.randomUUID();
  await db.insert(drawRuns).values({
    id: runId,
    groupId: group.id,
    adminId: admin.id,
    active: true,
    cancellationJustification: null,
    cancelledAt: null,
    createdAt: new Date(),
  });
  for (const [giver, receiver] of Object.entries(mapping)) {
    await db.insert(drawResults).values({
      id: crypto.randomUUID(),
      groupId: group.id,
      drawRunId: runId,
      giverId: giver,
      receiverId: receiver,
      createdAt: new Date(),
    });
  }

  const patch: Partial<Group> = { status: "drawn" };
  if (!group.drawAt) patch.drawAt = new Date();
  await db.update(groups).set(patch).where(eq(groups.id, group.id));
  await logEvent({
    groupId: group.id,
    eventType: "draw_run",
    actorId: admin.id,
    details: runId,
  });

  for (const pid of participants) {
    await createNotification({
      userId: pid,
      type: "draw_done",
      title: "Sorteio realizado!",
      body: `O sorteio do grupo ${group.name} foi realizado.`,
      groupId: group.id,
    });
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, pid)).limit(1);
    if (profile) {
      await notifyOperational(profile, {
        subject: "Sorteio realizado",
        html: `<p>O sorteio do grupo <b>${group.name}</b> foi realizado. Entre no app para revelar quem você tirou.</p>`,
        template: "draw_done",
      });
    }
  }

  return { id: runId, groupId: group.id, adminId: admin.id, active: true };
}

export async function deleteGroup(
  group: Group,
  admin: Profile,
  justification?: string | null,
) {
  if (group.status === "cancelled") {
    throw new HttpError(400, "Grupo já foi cancelado");
  }
  if (group.status === "drawn") {
    const [run] = await db
      .select()
      .from(drawRuns)
      .where(and(eq(drawRuns.groupId, group.id), eq(drawRuns.active, true)))
      .limit(1);
    if (run) {
      await db
        .update(drawRuns)
        .set({
          active: false,
          cancellationJustification: justification || "Grupo cancelado",
          cancelledAt: new Date(),
        })
        .where(eq(drawRuns.id, run.id));
      await db.delete(drawResults).where(eq(drawResults.drawRunId, run.id));
      await db.delete(reveals).where(eq(reveals.groupId, group.id));
    }
  }

  await db.update(groups).set({ status: "cancelled" }).where(eq(groups.id, group.id));
  const reason = justification || `O admin cancelou o grupo ${group.name}.`;
  await logEvent({
    groupId: group.id,
    eventType: "group_cancelled",
    actorId: admin.id,
    details: reason,
  });
  const members = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, group.id),
        inArray(groupMembers.status, ["accepted", "invited"]),
      ),
    );
  for (const m of members) {
    await createNotification({
      userId: m.profileId,
      type: "group_cancelled",
      title: "Grupo cancelado",
      body: reason,
      groupId: group.id,
    });
  }
}

export async function cancelDraw(
  group: Group,
  admin: Profile,
  justification?: string | null,
) {
  const [run] = await db
    .select()
    .from(drawRuns)
    .where(and(eq(drawRuns.groupId, group.id), eq(drawRuns.active, true)))
    .limit(1);
  if (!run) throw new HttpError(400, "Não há sorteio ativo");

  await db
    .update(drawRuns)
    .set({
      active: false,
      cancellationJustification: justification ?? null,
      cancelledAt: new Date(),
    })
    .where(eq(drawRuns.id, run.id));
  await db.delete(drawResults).where(eq(drawResults.drawRunId, run.id));
  await db.delete(reveals).where(eq(reveals.groupId, group.id));
  await db.update(groups).set({ status: "active" }).where(eq(groups.id, group.id));
  await logEvent({
    groupId: group.id,
    eventType: "draw_cancelled",
    actorId: admin.id,
    details: justification || "",
  });

  const members = await db
    .select()
    .from(groupMembers)
    .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.status, "accepted")));
  for (const m of members) {
    await createNotification({
      userId: m.profileId,
      type: "draw_cancelled",
      title: "Sorteio cancelado",
      body: justification || `O admin cancelou o sorteio de ${group.name}.`,
      groupId: group.id,
    });
  }
}

export async function myAssignment(group: Group, user: Profile) {
  if (group.status !== "drawn" && group.status !== "completed") {
    throw new HttpError(404, "Sorteio ainda não realizado");
  }
  const [run] = await db
    .select()
    .from(drawRuns)
    .where(and(eq(drawRuns.groupId, group.id), eq(drawRuns.active, true)))
    .limit(1);
  if (!run) throw new HttpError(404, "Sorteio não encontrado");

  const [result] = await db
    .select()
    .from(drawResults)
    .where(and(eq(drawResults.drawRunId, run.id), eq(drawResults.giverId, user.id)))
    .limit(1);
  if (!result) throw new HttpError(404, "Você não está no sorteio");

  const [receiver] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, result.receiverId))
    .limit(1);
  const [recvMember] = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, group.id),
        eq(groupMembers.profileId, result.receiverId),
      ),
    )
    .limit(1);
  const wl = recvMember
    ? memberWishlistText({ ...recvMember, profile: receiver })
    : receiver?.wishlist || "";
  const [reveal] = await db
    .select()
    .from(reveals)
    .where(and(eq(reveals.groupId, group.id), eq(reveals.profileId, user.id)))
    .limit(1);

  return {
    group_id: group.id,
    receiver: publicProfile(receiver, wl),
    first_revealed_at: reveal?.firstRevealedAt ?? null,
    reveal_mode: group.revealMode,
  };
}

export async function removeMember(
  group: Group,
  admin: Profile,
  memberProfileId: string,
) {
  if (group.status === "drawn") {
    throw new HttpError(400, "Cancele o sorteio antes de remover participantes");
  }
  if (memberProfileId === group.adminId) {
    throw new HttpError(400, "Não é possível remover o admin do grupo");
  }
  const [m] = await db
    .select()
    .from(groupMembers)
    .where(
      and(
        eq(groupMembers.groupId, group.id),
        eq(groupMembers.profileId, memberProfileId),
      ),
    )
    .limit(1);
  if (!m || m.status === "removed") {
    throw new HttpError(404, "Participante não encontrado");
  }
  await db.update(groupMembers).set({ status: "removed" }).where(eq(groupMembers.id, m.id));
  await logEvent({
    groupId: group.id,
    eventType: "member_removed",
    actorId: admin.id,
    details: memberProfileId,
  });
  await createNotification({
    userId: memberProfileId,
    type: "member_removed",
    title: "Removido do grupo",
    body: `Você foi removido do grupo ${group.name}.`,
    groupId: group.id,
  });
}

export async function recordReveal(group: Group, user: Profile) {
  const [existing] = await db
    .select()
    .from(reveals)
    .where(and(eq(reveals.groupId, group.id), eq(reveals.profileId, user.id)))
    .limit(1);
  if (existing) return existing;
  await myAssignment(group, user);
  const row = {
    id: crypto.randomUUID(),
    groupId: group.id,
    profileId: user.id,
    firstRevealedAt: new Date(),
  };
  await db.insert(reveals).values(row);
  return row;
}

export async function pairMap(group: Group) {
  if (group.status !== "completed") {
    throw new HttpError(
      403,
      "Mapa completo só disponível após conclusão do grupo (D+2 da entrega)",
    );
  }
  const [run] = await db
    .select()
    .from(drawRuns)
    .where(and(eq(drawRuns.groupId, group.id), eq(drawRuns.active, true)))
    .limit(1);
  if (!run) return [];
  const rows = await db
    .select()
    .from(drawResults)
    .where(eq(drawResults.drawRunId, run.id));
  const out = [];
  for (const row of rows) {
    const [giver] = await db.select().from(profiles).where(eq(profiles.id, row.giverId)).limit(1);
    const [receiver] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.id, row.receiverId))
      .limit(1);
    out.push({ giver: publicProfile(giver), receiver: publicProfile(receiver) });
  }
  return out;
}

export async function maybeCompleteGroups(): Promise<number> {
  const now = new Date();
  const drawn = await db.select().from(groups).where(eq(groups.status, "drawn"));
  let count = 0;
  for (const g of drawn) {
    if (!g.deliveryAt) continue;
    const delivery = new Date(g.deliveryAt);
    if (now.getTime() > delivery.getTime() + 2 * 24 * 60 * 60 * 1000) {
      await db.update(groups).set({ status: "completed" }).where(eq(groups.id, g.id));
      await logEvent({ groupId: g.id, eventType: "group_completed", details: "D+2" });
      count += 1;
    }
  }
  return count;
}

export async function createInvitesForTargets(
  group: Group,
  admin: Profile,
  emails: string[],
  phones: string[],
) {
  const created = [];
  const env = getAppEnv();
  for (const email of emails) {
    const token = newInviteToken();
    const inv = {
      id: crypto.randomUUID(),
      groupId: group.id,
      token,
      email: email.toLowerCase(),
      phone: null as string | null,
      status: "pending",
      sentAt: new Date(),
      acceptedAt: null as Date | null,
      createdAt: new Date(),
    };
    await db.insert(invites).values(inv);
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email.toLowerCase()))
      .limit(1);
    if (profile) {
      const [existing] = await db
        .select()
        .from(groupMembers)
        .where(
          and(
            eq(groupMembers.groupId, group.id),
            eq(groupMembers.profileId, profile.id),
          ),
        )
        .limit(1);
      if (!existing) {
        await db.insert(groupMembers).values({
          id: crypto.randomUUID(),
          groupId: group.id,
          profileId: profile.id,
          role: "member",
          status: "invited",
          assistedConfirm: false,
          wishlist: "",
          joinedAt: null,
          createdAt: new Date(),
        });
      }
      await createNotification({
        userId: profile.id,
        type: "invite",
        title: `Convite para ${group.name}`,
        body: "Você foi convidado para um Amigo Secreto.",
        groupId: group.id,
      });
      const link = `${env.frontendUrl.replace(/\/$/, "")}/convite/${token}`;
      await notifyOperational(profile, {
        subject: `Convite — ${group.name}`,
        html: `<p>Você foi convidado para <b>${group.name}</b>.</p><p><a href="${link}">Aceitar convite</a></p><p>Ou use o código: <b>${group.inviteCode}</b></p>`,
        template: "invite",
      });
    }
    created.push(inv);
  }
  for (const phone of phones) {
    const inv = {
      id: crypto.randomUUID(),
      groupId: group.id,
      token: newInviteToken(),
      email: null as string | null,
      phone,
      status: "pending",
      sentAt: new Date(),
      acceptedAt: null as Date | null,
      createdAt: new Date(),
    };
    await db.insert(invites).values(inv);
    created.push(inv);
  }
  await logEvent({
    groupId: group.id,
    eventType: "invites_sent",
    actorId: admin.id,
    details: `emails=${emails.length} phones=${phones.length}`,
  });
  return created;
}

export async function acceptInvite(
  user: Profile,
  opts: { token?: string | null; invite_code?: string | null },
): Promise<Group> {
  let group: Group | undefined;
  let invite:
    | {
        id: string;
        groupId: string;
        email: string | null;
        status: string;
      }
    | undefined;

  if (opts.token) {
    const [inv] = await db
      .select()
      .from(invites)
      .where(eq(invites.token, opts.token))
      .limit(1);
    if (!inv) throw new HttpError(404, "Convite inválido");
    invite = inv;
    const [g] = await db.select().from(groups).where(eq(groups.id, inv.groupId)).limit(1);
    group = g;
  } else if (opts.invite_code) {
    const [g] = await db
      .select()
      .from(groups)
      .where(eq(groups.inviteCode, opts.invite_code.toUpperCase()))
      .limit(1);
    if (!g) throw new HttpError(404, "Código inválido");
    group = g;
  } else {
    throw new HttpError(400, "Informe token ou código");
  }

  if (!group) throw new HttpError(404, "Grupo não encontrado");
  if (group.status === "drawn") {
    throw new HttpError(
      400,
      "Sorteio já realizado — peça ao admin para cancelar se quiser entrar",
    );
  }
  if (group.status === "completed") {
    throw new HttpError(400, "Grupo já concluído");
  }

  const [member] = await db
    .select()
    .from(groupMembers)
    .where(
      and(eq(groupMembers.groupId, group.id), eq(groupMembers.profileId, user.id)),
    )
    .limit(1);

  if (member?.status === "accepted") return group;

  if (member) {
    await db
      .update(groupMembers)
      .set({ status: "accepted", joinedAt: new Date() })
      .where(eq(groupMembers.id, member.id));
  } else {
    await db.insert(groupMembers).values({
      id: crypto.randomUUID(),
      groupId: group.id,
      profileId: user.id,
      role: "member",
      status: "accepted",
      assistedConfirm: false,
      wishlist: "",
      joinedAt: new Date(),
      createdAt: new Date(),
    });
  }

  if (invite) {
    await db
      .update(invites)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
        email: invite.email || user.email,
      })
      .where(eq(invites.id, invite.id));
  }

  await logEvent({
    groupId: group.id,
    eventType: "invite_accepted",
    actorId: user.id,
    details: user.nickname,
  });
  return group;
}
