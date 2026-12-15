// Production: set VITE_API_URL to the Neon Function URL + /api (Vercel project env).
// Local: neon dev → http://localhost:8787/api
const API_URL =
  (import.meta.env.VITE_API_URL as string) || 'http://localhost:8787/api'

let authToken: string | null = localStorage.getItem('as_token')

export function setAuthToken(token: string | null) {
  authToken = token
  if (token) localStorage.setItem('as_token', token)
  else localStorage.removeItem('as_token')
}

export function getAuthToken() {
  return authToken
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {})
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`)

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers })
  } catch (err) {
    const hint =
      `Não foi possível falar com a API (${API_URL}). ` +
      `Confira VITE_API_URL no Vercel e CORS_ORIGIN na Neon Function ` +
      `(inclua a URL do site, ex. https://seu-app.vercel.app).`
    throw Object.assign(new Error(hint), {
      status: 0,
      detail: hint,
      cause: err,
    })
  }
  if (!res.ok) {
    let body: unknown = await res.text()
    try {
      body = JSON.parse(body as string)
    } catch {
      /* keep text */
    }
    // FastAPI wraps payloads as { detail: ... } — unwrap so callers can use err.detail directly.
    const detail =
      body && typeof body === 'object' && body !== null && 'detail' in body
        ? (body as { detail: unknown }).detail
        : body
    let message = `API error (${res.status})`
    if (typeof detail === 'string') {
      message = detail
    } else if (Array.isArray(detail) && detail[0]?.msg) {
      message = String(detail[0].msg)
    } else if (detail && typeof detail === 'object' && 'message' in detail) {
      message = String((detail as { message: unknown }).message)
    }
    throw Object.assign(new Error(message), { status: res.status, detail })
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}
