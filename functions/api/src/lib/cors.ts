import { getAppEnv } from "./env.js";

export type CorsHeaderMap = Record<string, string>;

const VERCEL_APP = /^https:\/\/[a-z0-9-]+(?:-[a-z0-9]+)*\.vercel\.app$/i;

/** Exact origins from env, `*`, glob patterns, or any https://*.vercel.app host. */
export function isOriginAllowed(origin: string, allowed: string[]): boolean {
  if (!origin) return true;
  if (allowed.includes("*")) return true;
  if (allowed.includes(origin)) return true;
  // Preview/production Vercel hosts (do not rely on `*` surviving Function env).
  if (VERCEL_APP.test(origin)) return true;
  for (const entry of allowed) {
    if (!entry.includes("*")) continue;
    const re = new RegExp(
      `^${entry
        .split("*")
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join("[^/]+")}$`,
    );
    if (re.test(origin)) return true;
  }
  return false;
}

export function corsHeaders(request: Request): CorsHeaderMap {
  const origin = request.headers.get("Origin") || "";
  const allowed = getAppEnv().corsOrigins;
  const headers: CorsHeaderMap = {
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, X-Job-Secret, X-Error-Code",
    "Access-Control-Expose-Headers": "X-Error-Code",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  if (!origin) return headers;

  if (isOriginAllowed(origin, allowed)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function withCors(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeaders(request))) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
