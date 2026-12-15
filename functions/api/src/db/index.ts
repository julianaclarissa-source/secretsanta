import { attachDatabasePool } from "@neon/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

const connectionString =
  process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || "";

export const pool = new Pool({
  connectionString,
  max: 5,
});

if (connectionString) {
  attachDatabasePool(pool);
}

export const db = drizzle(pool, { schema });
