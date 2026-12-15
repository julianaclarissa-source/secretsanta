import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv(file: string) {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const i = trimmed.indexOf("=");
    const k = trimmed.slice(0, i).trim();
    let v = trimmed.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnv(".env.local");
loadEnv("backend/.env");

const { ensureSchema } = await import("../src/db/ensureSchema.js");
const { pool } = await import("../src/db/index.js");

await ensureSchema();
console.log("Schema ensured on", process.env.NEON_BRANCH || "database");
await pool.end();
