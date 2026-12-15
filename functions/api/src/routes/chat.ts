import { and, asc, eq, isNull, or } from "drizzle-orm";
import { Hono } from "hono";
import { db } from "../db/index.js";
import { chatMessages, groups, profiles } from "../db/schema.js";
import type { AppVariables } from "../lib/auth.js";
import { requireUser } from "../lib/auth.js";
import { HttpError } from "../lib/errors.js";
import * as groupSvc from "../services/groups.js";
import { createNotification } from "../services/notifications.js";

export const chatRoutes = new Hono<{ Variables: AppVariables }>();

chatRoutes.use("*", requireUser);

function serialize(
  m: typeof chatMessages.$inferSelect,
  sender: typeof profiles.$inferSelect | null,
  viewerId: string,
  isAdmin: boolean,
) {
  const anonymous = m.isAnonymous;
  return {
    id: m.id,
    body: m.body,
    is_anonymous: m.isAnonymous,
    recipient_type: m.recipientType,
    recipient_id: m.recipientId,
    parent_id: m.parentId,
    sender_label: anonymous ? "Anônimo" : sender?.nickname || "Participante",
    sender_id: anonymous ? null : m.senderId,
    sender_photo_url: anonymous ? null : sender?.photoUrl ?? null,
    created_at: m.createdAt,
    deleted: false,
    can_delete: isAdmin || m.senderId === viewerId,
  };
}

chatRoutes.get("/:groupId/messages", async (c) => {
  const groupId = c.req.param("groupId");
  const user = c.get("user");
  const membership = await groupSvc.requireMembership(groupId, user);
  const isAdmin = membership.role === "admin";
  const rows = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.groupId, groupId),
        isNull(chatMessages.deletedAt),
        or(
          eq(chatMessages.recipientType, "all"),
          eq(chatMessages.senderId, user.id),
          eq(chatMessages.recipientId, user.id),
        ),
      ),
    )
    .orderBy(asc(chatMessages.createdAt));

  const out = [];
  for (const m of rows) {
    const [sender] = m.isAnonymous
      ? [null]
      : await db.select().from(profiles).where(eq(profiles.id, m.senderId)).limit(1);
    out.push(serialize(m, sender ?? null, user.id, isAdmin));
  }
  return c.json(out);
});

chatRoutes.post("/:groupId/messages", async (c) => {
  const groupId = c.req.param("groupId");
  const user = c.get("user");
  const membership = await groupSvc.requireMembership(groupId, user);
  const isAdmin = membership.role === "admin";
  const [group] = await db.select().from(groups).where(eq(groups.id, groupId)).limit(1);
  if (!group) throw new HttpError(404, "Grupo não encontrado");
  if (group.status === "completed") {
    throw new HttpError(400, "Chat arquivado — grupo concluído");
  }

  const body = await c.req.json<{
    body: string;
    is_anonymous?: boolean;
    recipient_type?: string;
    recipient_id?: string | null;
    parent_id?: string | null;
  }>();
  const text = (body.body || "").trim();
  if (!text || text.length > 2000) throw new HttpError(400, "Mensagem inválida");

  let parent: typeof chatMessages.$inferSelect | null = null;
  if (body.parent_id) {
    const [p] = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.id, body.parent_id))
      .limit(1);
    if (!p || p.groupId !== groupId || p.deletedAt) {
      throw new HttpError(404, "Mensagem pai não encontrada");
    }
    if (p.parentId) {
      const [root] = await db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.id, p.parentId))
        .limit(1);
      parent = root || p;
    } else {
      parent = p;
    }
  }

  let storedType = "all";
  let storedRid: string | null = null;
  if (body.parent_id) {
    storedType = "all";
  } else if ((body.recipient_type || "all") === "all") {
    storedType = "all";
  } else if (body.recipient_type === "assignment") {
    try {
      const assign = await groupSvc.myAssignment(group, user);
      storedType = "user";
      storedRid = assign.receiver.id;
    } catch {
      throw new HttpError(
        400,
        "Só é possível enviar para 'Quem eu tirei' após o sorteio",
      );
    }
  } else if (body.recipient_type === "user") {
    if (!body.recipient_id) throw new HttpError(400, "Informe o destinatário");
    storedType = "user";
    storedRid = body.recipient_id;
  } else {
    throw new HttpError(400, "Destinatário inválido");
  }

  const msg = {
    id: crypto.randomUUID(),
    groupId,
    senderId: user.id,
    parentId: parent?.id ?? null,
    isAnonymous: Boolean(body.is_anonymous),
    recipientType: storedType,
    recipientId: storedRid,
    body: text,
    deletedAt: null as Date | null,
    createdAt: new Date(),
  };
  await db.insert(chatMessages).values(msg);

  const notifyIds = new Set<string>();
  if (storedRid && storedRid !== user.id) notifyIds.add(storedRid);
  if (parent && parent.senderId !== user.id) notifyIds.add(parent.senderId);
  for (const uid of notifyIds) {
    await createNotification({
      userId: uid,
      type: "chat_direct",
      title: "Nova mensagem no Chat",
      body: "Você recebeu uma mensagem" + (msg.isAnonymous ? " anônima" : ""),
      groupId,
      digestPending: true,
    });
  }

  return c.json(serialize(msg, user, user.id, isAdmin));
});

chatRoutes.delete("/:groupId/messages/:messageId", async (c) => {
  const groupId = c.req.param("groupId");
  const messageId = c.req.param("messageId");
  const user = c.get("user");
  const membership = await groupSvc.requireMembership(groupId, user);
  const [msg] = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.id, messageId))
    .limit(1);
  if (!msg || msg.groupId !== groupId || msg.deletedAt) {
    throw new HttpError(404, "Mensagem não encontrada");
  }
  if (membership.role !== "admin" && msg.senderId !== user.id) {
    throw new HttpError(403, "Sem permissão");
  }
  const now = new Date();
  await db.update(chatMessages).set({ deletedAt: now }).where(eq(chatMessages.id, msg.id));
  const children = await db
    .select()
    .from(chatMessages)
    .where(and(eq(chatMessages.parentId, msg.id), isNull(chatMessages.deletedAt)));
  for (const child of children) {
    await db
      .update(chatMessages)
      .set({ deletedAt: now })
      .where(eq(chatMessages.id, child.id));
  }
  return c.json({ detail: "Mensagem removida" });
});
