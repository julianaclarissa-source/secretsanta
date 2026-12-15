import { Hono } from "hono";
import { optionalUser } from "../lib/auth.js";
import { getAppEnv } from "../lib/env.js";
import { ensureSeedAllowed, seedDemo } from "../services/seed.js";

export const seedRoutes = new Hono();

seedRoutes.get("/status", (c) => {
  const env = getAppEnv();
  return c.json({ enabled: env.seedEnabled, app_env: env.appEnv });
});

seedRoutes.post("/demo", async (c) => {
  ensureSeedAllowed();
  const body = await c.req.json<{
    group_id?: string | null;
    n_bots?: number;
    state?: string;
    with_exclusions?: boolean;
  }>().catch(() => ({} as Record<string, never>));
  const user = await optionalUser(c);
  const result = await seedDemo({
    actingAdmin: user,
    groupId: body.group_id,
    nBots: Math.min(40, Math.max(3, body.n_bots ?? 8)),
    state: body.state || "pre_draw",
    withExclusions: body.with_exclusions !== false,
  });
  return c.json(result);
});

seedRoutes.post("/disabled-check", (c) => {
  ensureSeedAllowed();
  return c.json({ detail: "enabled" });
});
