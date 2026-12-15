import { Hono } from "hono";
import { corsHeaders, withCors } from "./lib/cors.js";
import { HttpError, errorResponse } from "./lib/errors.js";
import { ensureSchema } from "./db/ensureSchema.js";
import { authRoutes } from "./routes/auth.js";
import { chatRoutes } from "./routes/chat.js";
import { groupsRoutes } from "./routes/groups.js";
import { jobsRoutes } from "./routes/jobs.js";
import { notificationsRoutes } from "./routes/notifications.js";
import { profilesRoutes } from "./routes/profiles.js";
import { seedRoutes } from "./routes/seed.js";

const app = new Hono();

let schemaReady: Promise<void> | null = null;
function ready() {
  if (!schemaReady) schemaReady = ensureSchema().catch((err) => {
    schemaReady = null;
    throw err;
  });
  return schemaReady;
}

app.use("*", async (c, next) => {
  if (c.req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(c.req.raw) });
  }
  await ready();
  await next();
});

app.onError((err, c) => {
  const res = err instanceof HttpError ? errorResponse(err) : errorResponse(err);
  return withCors(c.req.raw, res);
});

app.use("*", async (c, next) => {
  await next();
  const headers = corsHeaders(c.req.raw);
  for (const [k, v] of Object.entries(headers)) {
    c.header(k, v);
  }
});

app.get("/", (c) => c.json({ ok: true, service: "amigo-secreto-api" }));
app.get("/api/health", (c) => c.json({ status: "ok" }));

app.route("/api/auth", authRoutes);
app.route("/api/me", profilesRoutes);
app.route("/api/groups", groupsRoutes);
app.route("/api/groups", chatRoutes);
app.route("/api/notifications", notificationsRoutes);
app.route("/api/jobs", jobsRoutes);
app.route("/api/seed", seedRoutes);

export default app;
