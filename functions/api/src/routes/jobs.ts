import { Hono } from "hono";
import { requireJobOrTrigger } from "../lib/jobAuth.js";
import { maybeCompleteGroups } from "../services/groups.js";

export const jobsRoutes = new Hono();

jobsRoutes.post("/complete-groups", async (c) => {
  await requireJobOrTrigger(c);
  const n = await maybeCompleteGroups();
  return c.json({ detail: `completed=${n}` });
});
