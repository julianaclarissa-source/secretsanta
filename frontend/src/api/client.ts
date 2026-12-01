const API_URL = (import.meta.env.VITE_API_URL as string) || 'http://localhost:8000/api'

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

  const res = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (!res.ok) {
    let detail: unknown = await res.text()
    try {
      detail = JSON.parse(detail as string)
    } catch {
      /* keep text */
    }
    throw Object.assign(new Error('API error'), { status: res.status, detail })
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}
