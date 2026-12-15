import { db } from "../db/index.js";
import { groupEventLog, notifications } from "../db/schema.js";

export async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body?: string;
  groupId?: string | null;
  digestPending?: boolean;
}) {
  const row = {
    id: crypto.randomUUID(),
    userId: input.userId,
    groupId: input.groupId ?? null,
    type: input.type,
    title: input.title,
    body: input.body ?? "",
    read: false,
    digestPending: input.digestPending ?? false,
    createdAt: new Date(),
  };
  await db.insert(notifications).values(row);
  return row;
}

export async function logEvent(input: {
  groupId: string;
  eventType: string;
  details?: string;
  actorId?: string | null;
}) {
  await db.insert(groupEventLog).values({
    id: crypto.randomUUID(),
    groupId: input.groupId,
    actorId: input.actorId ?? null,
    eventType: input.eventType,
    details: input.details ?? "",
    createdAt: new Date(),
  });
}
