export class HttpError extends Error {
  status: number;
  detail: string | Record<string, unknown>;
  headers: Record<string, string>;

  constructor(
    status: number,
    detail: string | Record<string, unknown>,
    headers: Record<string, string> = {},
  ) {
    super(typeof detail === "string" ? detail : JSON.stringify(detail));
    this.status = status;
    this.detail = detail;
    this.headers = headers;
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json(
      { detail: err.detail },
      { status: err.status, headers: err.headers },
    );
  }
  console.error(err);
  return Response.json({ detail: "Erro interno" }, { status: 500 });
}
