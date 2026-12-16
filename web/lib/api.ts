import { Category, Product, Subcategory } from './types'

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'
export const JWT_SECRET = process.env.NEXT_PUBLIC_JWT_SECRET ?? ''

export class ApiError extends Error {
  status: number
  detail?: string
  fields?: string[]

  constructor(status: number, message: string, detail?: string, fields?: string[]) {
    super(message)
    this.status = status
    this.detail = detail
    this.fields = fields
  }
}

type RequestOptions = {
  method?: string
  body?: Record<string, unknown>
  token?: string
  tokenInBody?: boolean
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { 'X-Jwt-Secret': JWT_SECRET }
  const tokenInBody = options.tokenInBody ?? method !== 'GET'
  let body: string | undefined

  if (tokenInBody) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify({ ...(options.body ?? {}), token: options.token ?? '' })
  } else if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  const response = await fetch(`${API_URL}${path}`, { method, headers, body })
  const text = await response.text()
  const payload = text ? (JSON.parse(text) as { message?: string; detail?: string; fields?: string[] }) : null
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.message ?? 'La solicitud falló',
      payload?.detail,
      payload?.fields,
    )
  }
  return payload as T
}

export function login(username: string, password: string) {
  const query = new URLSearchParams({ username, password })
  return api<{ accessToken: string }>(`/auth/login?${query.toString()}`)
}

export function listProducts(token: string) {
  return api<Product[]>('/products', { token })
}

export function getProduct(token: string, id: number) {
  return api<Product>(`/products/${id}`, { token })
}

export function listCategories(token: string) {
  return api<Category[]>('/categories', { token })
}

export function listSubcategories(token: string, categoryCode: string) {
  return api<Subcategory[]>(`/categories/${encodeURIComponent(categoryCode)}/subcategories`, { token })
}

export function saveProduct(token: string, body: Record<string, unknown>, id?: number) {
  if (id) return api<Product>(`/products/${id}`, { method: 'PUT', token, body })
  return api<Product>('/products', { method: 'POST', token, body })
}

export function deleteProduct(token: string, id: number) {
  return api<{ deleted: boolean }>(`/products/${id}/delete`, { token, tokenInBody: true })
}
