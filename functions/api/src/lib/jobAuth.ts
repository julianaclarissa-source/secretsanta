import { parseTriggerDelivery } from "@neon/functions/triggers";
import type { Context } from "hono";
import { requireJobSecret } from "./auth.js";
import { HttpError } from "./errors.js";

/** Accept either X-Job-Secret (manual/ops) or a verified Neon Function Trigger. */
export async function requireJobOrTrigger(c: Context): Promise<void> {
  const job = c.req.header("x-job-secret");
  if (job) {
    requireJobSecret(c);
    return;
  }

  const parsed = await parseTriggerDelivery(c.req.raw);
  if (parsed.ok) return;

  throw new HttpError(403, "Invalid or missing job secret");
}
