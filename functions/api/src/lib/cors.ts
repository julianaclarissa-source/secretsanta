import { getAppEnv } from "./env.js";

export type CorsHeaderMap = Record<string, string>;

export function corsHeaders(request: Request): CorsHeaderMap {
  const origin = request.headers.get("Origin") || "";
  const allowed = getAppEnv().corsOrigins;
  const allow =
    allowed.includes("*") || allowed.includes(origin)
      ? origin || allowed[0] || "*"
      : allowed[0] || "*";

  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers":
      "Authorization, Content-Type, X-Job-Secret, X-Error-Code",
    "Access-Control-Expose-Headers": "X-Error-Code",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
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
