import { pool } from "./index.js";

/** Idempotent DDL so Neon matches Drizzle models (text enums, string UUIDs). */
export async function ensureSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS profiles (
      id varchar(36) PRIMARY KEY,
      email varchar(320) NOT NULL UNIQUE,
      password_hash text,
      nickname varchar(80) NOT NULL DEFAULT '',
      photo_url text,
      motto varchar(280) NOT NULL DEFAULT '',
      wishlist text NOT NULL DEFAULT '',
      phone varchar(32),
      notify_sino boolean NOT NULL DEFAULT true,
      notify_email_digest boolean NOT NULL DEFAULT true,
      notify_operational_email boolean NOT NULL DEFAULT true,
      created_at timestamptz DEFAULT now()
    );

    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS password_hash text;
    ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT true;

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      id varchar(36) PRIMARY KEY,
      profile_id varchar(36) NOT NULL REFERENCES profiles(id),
      token varchar(64) NOT NULL UNIQUE,
      expires_at timestamptz NOT NULL,
      used_at timestamptz,
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS groups (
      id varchar(36) PRIMARY KEY,
      name varchar(120) NOT NULL,
      cover_url text,
      invite_code varchar(16) NOT NULL UNIQUE,
      draw_at timestamptz,
      delivery_at timestamptz,
      reveal_mode varchar(32) NOT NULL DEFAULT 'scratch',
      status varchar(32) NOT NULL DEFAULT 'active',
      admin_id varchar(36) NOT NULL REFERENCES profiles(id),
      exclude_pairs_from_group_id varchar(36),
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      profile_id varchar(36) NOT NULL REFERENCES profiles(id),
      role varchar(32) NOT NULL DEFAULT 'member',
      status varchar(32) NOT NULL DEFAULT 'invited',
      assisted_confirm boolean NOT NULL DEFAULT false,
      wishlist text NOT NULL DEFAULT '',
      joined_at timestamptz,
      created_at timestamptz DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_group_profile ON group_members(group_id, profile_id);
    ALTER TABLE group_members ADD COLUMN IF NOT EXISTS wishlist text NOT NULL DEFAULT '';
    ALTER TABLE group_members ADD COLUMN IF NOT EXISTS joined_at timestamptz;
    ALTER TABLE group_members ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

    CREATE TABLE IF NOT EXISTS invites (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      token varchar(64) NOT NULL UNIQUE,
      email varchar(320),
      phone varchar(32),
      status varchar(32) NOT NULL DEFAULT 'pending',
      sent_at timestamptz,
      accepted_at timestamptz,
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS draw_exclusions (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      giver_id varchar(36) NOT NULL REFERENCES profiles(id),
      forbidden_receiver_id varchar(36) NOT NULL REFERENCES profiles(id),
      restriction_id varchar(36) NOT NULL,
      created_at timestamptz DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_exclusion_edge
      ON draw_exclusions(group_id, giver_id, forbidden_receiver_id);

    CREATE TABLE IF NOT EXISTS draw_runs (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      admin_id varchar(36) NOT NULL REFERENCES profiles(id),
      active boolean NOT NULL DEFAULT true,
      cancellation_justification text,
      cancelled_at timestamptz,
      created_at timestamptz DEFAULT now()
    );
    ALTER TABLE draw_runs ADD COLUMN IF NOT EXISTS cancellation_justification text;

    CREATE TABLE IF NOT EXISTS draw_results (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      draw_run_id varchar(36) NOT NULL REFERENCES draw_runs(id),
      giver_id varchar(36) NOT NULL REFERENCES profiles(id),
      receiver_id varchar(36) NOT NULL REFERENCES profiles(id),
      created_at timestamptz DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_run_giver ON draw_results(draw_run_id, giver_id);

    CREATE TABLE IF NOT EXISTS reveals (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      profile_id varchar(36) NOT NULL REFERENCES profiles(id),
      first_revealed_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_reveal ON reveals(group_id, profile_id);

    CREATE TABLE IF NOT EXISTS notifications (
      id varchar(36) PRIMARY KEY,
      user_id varchar(36) NOT NULL REFERENCES profiles(id),
      group_id varchar(36),
      type varchar(64) NOT NULL,
      title varchar(200) NOT NULL,
      body text NOT NULL DEFAULT '',
      read boolean NOT NULL DEFAULT false,
      digest_pending boolean NOT NULL DEFAULT false,
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS group_event_log (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      actor_id varchar(36),
      event_type varchar(64) NOT NULL,
      details text NOT NULL DEFAULT '',
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS email_delivery_logs (
      id varchar(36) PRIMARY KEY,
      user_id varchar(36),
      to_email varchar(320) NOT NULL,
      subject varchar(300) NOT NULL,
      template varchar(64) NOT NULL,
      status varchar(32) NOT NULL DEFAULT 'queued',
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS nickname_history (
      id varchar(36) PRIMARY KEY,
      profile_id varchar(36) NOT NULL REFERENCES profiles(id),
      nickname varchar(80) NOT NULL,
      photo_url varchar(500),
      created_at timestamptz DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id varchar(36) PRIMARY KEY,
      group_id varchar(36) NOT NULL REFERENCES groups(id),
      sender_id varchar(36) NOT NULL REFERENCES profiles(id),
      parent_id varchar(36),
      is_anonymous boolean NOT NULL DEFAULT false,
      recipient_type varchar(32) NOT NULL DEFAULT 'all',
      recipient_id varchar(36),
      body text NOT NULL,
      deleted_at timestamptz,
      created_at timestamptz DEFAULT now()
    );
  `);
}
