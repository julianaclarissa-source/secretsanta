import {
  boolean,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const profiles = pgTable("profiles", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash"),
  nickname: varchar("nickname", { length: 80 }).notNull().default(""),
  photoUrl: text("photo_url"),
  motto: varchar("motto", { length: 280 }).notNull().default(""),
  wishlist: text("wishlist").notNull().default(""),
  phone: varchar("phone", { length: 32 }),
  emailVerified: boolean("email_verified").notNull().default(true),
  notifySino: boolean("notify_sino").notNull().default(true),
  notifyEmailDigest: boolean("notify_email_digest").notNull().default(true),
  notifyOperationalEmail: boolean("notify_operational_email")
    .notNull()
    .default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const emailVerificationTokens = pgTable("email_verification_tokens", {
  id: varchar("id", { length: 36 }).primaryKey(),
  profileId: varchar("profile_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  token: varchar("token", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const groups = pgTable("groups", {
  id: varchar("id", { length: 36 }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  coverUrl: text("cover_url"),
  inviteCode: varchar("invite_code", { length: 16 }).notNull().unique(),
  drawAt: timestamp("draw_at", { withTimezone: true }),
  deliveryAt: timestamp("delivery_at", { withTimezone: true }),
  revealMode: varchar("reveal_mode", { length: 32 }).notNull().default("scratch"),
  status: varchar("status", { length: 32 }).notNull().default("active"),
  adminId: varchar("admin_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  excludePairsFromGroupId: varchar("exclude_pairs_from_group_id", {
    length: 36,
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const groupMembers = pgTable(
  "group_members",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    groupId: varchar("group_id", { length: 36 })
      .notNull()
      .references(() => groups.id),
    profileId: varchar("profile_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    role: varchar("role", { length: 32 }).notNull().default("member"),
    status: varchar("status", { length: 32 }).notNull().default("invited"),
    assistedConfirm: boolean("assisted_confirm").notNull().default(false),
    wishlist: text("wishlist").notNull().default(""),
    joinedAt: timestamp("joined_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("uq_group_profile").on(t.groupId, t.profileId)],
);

export const invites = pgTable("invites", {
  id: varchar("id", { length: 36 }).primaryKey(),
  groupId: varchar("group_id", { length: 36 })
    .notNull()
    .references(() => groups.id),
  token: varchar("token", { length: 64 }).notNull().unique(),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  status: varchar("status", { length: 32 }).notNull().default("pending"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const drawExclusions = pgTable(
  "draw_exclusions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    groupId: varchar("group_id", { length: 36 })
      .notNull()
      .references(() => groups.id),
    giverId: varchar("giver_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    forbiddenReceiverId: varchar("forbidden_receiver_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    restrictionId: varchar("restriction_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_exclusion_edge").on(
      t.groupId,
      t.giverId,
      t.forbiddenReceiverId,
    ),
  ],
);

export const drawRuns = pgTable("draw_runs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  groupId: varchar("group_id", { length: 36 })
    .notNull()
    .references(() => groups.id),
  adminId: varchar("admin_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  active: boolean("active").notNull().default(true),
  cancellationJustification: text("cancellation_justification"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const drawResults = pgTable(
  "draw_results",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    groupId: varchar("group_id", { length: 36 })
      .notNull()
      .references(() => groups.id),
    drawRunId: varchar("draw_run_id", { length: 36 })
      .notNull()
      .references(() => drawRuns.id),
    giverId: varchar("giver_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    receiverId: varchar("receiver_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [uniqueIndex("uq_run_giver").on(t.drawRunId, t.giverId)],
);

export const reveals = pgTable(
  "reveals",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    groupId: varchar("group_id", { length: 36 })
      .notNull()
      .references(() => groups.id),
    profileId: varchar("profile_id", { length: 36 })
      .notNull()
      .references(() => profiles.id),
    firstRevealedAt: timestamp("first_revealed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("uq_reveal").on(t.groupId, t.profileId)],
);

export const notifications = pgTable("notifications", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  groupId: varchar("group_id", { length: 36 }),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull().default(""),
  read: boolean("read").notNull().default(false),
  digestPending: boolean("digest_pending").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const groupEventLog = pgTable("group_event_log", {
  id: varchar("id", { length: 36 }).primaryKey(),
  groupId: varchar("group_id", { length: 36 })
    .notNull()
    .references(() => groups.id),
  actorId: varchar("actor_id", { length: 36 }),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  details: text("details").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const emailDeliveryLogs = pgTable("email_delivery_logs", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: varchar("user_id", { length: 36 }),
  toEmail: varchar("to_email", { length: 320 }).notNull(),
  subject: varchar("subject", { length: 300 }).notNull(),
  template: varchar("template", { length: 64 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const nicknameHistory = pgTable("nickname_history", {
  id: varchar("id", { length: 36 }).primaryKey(),
  profileId: varchar("profile_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  nickname: varchar("nickname", { length: 80 }).notNull(),
  photoUrl: varchar("photo_url", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id", { length: 36 }).primaryKey(),
  groupId: varchar("group_id", { length: 36 })
    .notNull()
    .references(() => groups.id),
  senderId: varchar("sender_id", { length: 36 })
    .notNull()
    .references(() => profiles.id),
  parentId: varchar("parent_id", { length: 36 }),
  isAnonymous: boolean("is_anonymous").notNull().default(false),
  recipientType: varchar("recipient_type", { length: 32 }).notNull().default("all"),
  recipientId: varchar("recipient_id", { length: 36 }),
  body: text("body").notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export type Profile = typeof profiles.$inferSelect;
export type Group = typeof groups.$inferSelect;
export type GroupMember = typeof groupMembers.$inferSelect;
