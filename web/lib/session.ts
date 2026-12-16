import { Session } from './types'

const TOKEN_KEY = 'accessToken'

export function readToken(): string {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem(TOKEN_KEY) ?? ''
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

export function readSession(): Session | null {
  const token = readToken()
  if (!token) return null
  const segment = token.split('.')[1]
  if (!segment) return null
  try {
    const json = atob(segment.replace(/-/g, '+').replace(/_/g, '/'))
    const payload = JSON.parse(json) as { sub?: string; role?: string }
    if (!payload.role) return null
    return { username: payload.sub ?? '', role: payload.role }
  } catch {
    return null
  }
}
