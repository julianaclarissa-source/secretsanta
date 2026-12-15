import { and, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { drawExclusions, groupMembers, groups, profiles, type Profile } from "../db/schema.js";
import { getAppEnv } from "../lib/env.js";
import { HttpError } from "../lib/errors.js";
import { addExclusion, createGroup, runDraw } from "./groups.js";

const BOT_NAMES: Array<[string, string]> = [
  ["Ana", "Café e livros"],
  ["Bruno", "Futebol e games"],
  ["Carla", "Plantas e arte"],
  ["Diego", "Música ao vivo"],
  ["Elena", "Viagens curtas"],
  ["Felipe", "Culinária"],
  ["Gina", "Yoga e chá"],
  ["Hugo", "Fotografia"],
  ["Iris", "Séries e pipoca"],
  ["João", "Corrida matinal"],
];

export function ensureSeedAllowed() {
  if (!getAppEnv().seedEnabled) {
    throw new HttpError(403, "Seed desabilitado neste ambiente");
  }
}

export async function seedDemo(opts: {
  actingAdmin?: Profile | null;
  groupId?: string | null;
  nBots: number;
  state: string;
  withExclusions: boolean;
}) {
  ensureSeedAllowed();
  const env = getAppEnv();

  let admin: Profile;
  const [existingAdmin] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, "admin@demo.local"))
    .limit(1);
  if (existingAdmin) {
    admin = existingAdmin;
  } else {
    const row = {
      id: crypto.randomUUID(),
      email: "admin@demo.local",
      nickname: "Admin Demo",
      passwordHash: null as string | null,
      photoUrl: null as string | null,
      motto: "Organizando a festa",
      wishlist: "Caneca + chocolate",
      phone: null as string | null,
      emailVerified: true,
      notifySino: true,
      notifyEmailDigest: true,
      notifyOperationalEmail: true,
      createdAt: new Date(),
    };
    await db.insert(profiles).values(row);
    admin = row as Profile;
  }

  let group;
  if (opts.actingAdmin && opts.groupId) {
    const [g] = await db.select().from(groups).where(eq(groups.id, opts.groupId)).limit(1);
    if (!g) throw new HttpError(404, "Grupo não encontrado");
    group = g;
    admin = opts.actingAdmin;
  } else {
    const now = Date.now();
    group = await createGroup(admin, {
      name: "Grupo Demo Amigo Secreto",
      draw_at: new Date(now + 3 * 86400000),
      delivery_at: new Date(now + 20 * 86400000),
      reveal_mode: "scratch",
    });
  }

  const botEmails: string[] = [];
  const bots: Profile[] = [];
  for (let i = 0; i < opts.nBots; i++) {
    const [name, motto] = BOT_NAMES[i % BOT_NAMES.length];
    const email = `bot${i + 1}@demo.local`;
    let [bot] = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (!bot) {
      const row = {
        id: crypto.randomUUID(),
        email,
        nickname: `${name} Bot`,
        passwordHash: null as string | null,
        photoUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
        motto,
        wishlist: `https://example.com/wish/${i + 1}\nMeias coloridas`,
        phone: null as string | null,
        emailVerified: true,
        notifySino: true,
        notifyEmailDigest: true,
        notifyOperationalEmail: true,
        createdAt: new Date(),
      };
      await db.insert(profiles).values(row);
      bot = row as Profile;
    }
    const [existing] = await db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, group.id), eq(groupMembers.profileId, bot.id)))
      .limit(1);
    if (!existing) {
      await db.insert(groupMembers).values({
        id: crypto.randomUUID(),
        groupId: group.id,
        profileId: bot.id,
        role: "member",
        status: "accepted",
        assistedConfirm: false,
        wishlist: "",
        joinedAt: new Date(),
        createdAt: new Date(),
      });
    }
    botEmails.push(email);
    bots.push(bot);
  }

  if (opts.withExclusions && bots.length >= 2) {
    await db.delete(drawExclusions).where(eq(drawExclusions.groupId, group.id));
    try {
      await addExclusion(group, admin, bots[0].id, bots[1].id, true);
    } catch {
      /* ignore quota / balance in demo */
    }
  }

  if (opts.state === "drawn" || opts.state === "completed") {
    await db.update(groups).set({ status: "active" }).where(eq(groups.id, group.id));
    const [fresh] = await db.select().from(groups).where(eq(groups.id, group.id)).limit(1);
    await runDraw(fresh!, admin, true);
  }

  if (opts.state === "completed") {
    await db
      .update(groups)
      .set({
        status: "completed",
        deliveryAt: new Date(Date.now() - 3 * 86400000),
      })
      .where(eq(groups.id, group.id));
  }

  const [finalGroup] = await db.select().from(groups).where(eq(groups.id, group.id)).limit(1);

  return {
    group_id: finalGroup!.id,
    invite_code: finalGroup!.inviteCode,
    admin_id: admin.id,
    admin_email: admin.email,
    bot_emails: botEmails,
    bot_ids: bots.map((b) => b.id),
    demo_password: env.demoPassword,
    state: opts.state,
  };
}
