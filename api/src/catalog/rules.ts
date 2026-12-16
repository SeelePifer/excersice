export type ProductFields = {
  upcCode?: string | null
  categoryCode?: string | null
  subCategoryCode?: string | null
}

export type StoredUser = {
  username: string
  password: string
  role: string
} | null

export type AccessInput = {
  secret?: string
  token?: string
  mutation: boolean
  payload: { sub?: string; role?: string } | null
  tokenError: boolean
}

export type AccessDecision =
  | { allow: true; role: 'admin' | 'manager'; username: string }
  | { allow: false; status: 401 | 403; message: string }

const REQUIRED_FIELDS = ['upcCode', 'categoryCode', 'subCategoryCode'] as const

export function missingProductFields(input: ProductFields): string[] {
  return REQUIRED_FIELDS.filter((field) => {
    const value = input[field]
    return value === undefined || value === null || value === ''
  })
}

export function subcategoryBelongs(
  categoryCode: string,
  subCategoryCode: string,
  pairs: { categoryCode: string; code: string }[],
): boolean {
  return pairs.some(
    (pair) => pair.categoryCode === categoryCode && pair.code === subCategoryCode,
  )
}

export function upcTaken(
  products: { id: number; upcCode: string }[],
  upcCode: string,
  selfId?: number,
): boolean {
  return products.some((product) => product.upcCode === upcCode && product.id !== selfId)
}

export function loginFailure(user: StoredUser, password: string): string | null {
  if (!user) return 'El usuario no existe'
  if (user.password !== password) return 'La contraseña es incorrecta'
  return null
}

export function decideAccess(input: AccessInput): AccessDecision {
  if (!input.secret) {
    return { allow: false, status: 401, message: 'Falta el header X-Jwt-Secret' }
  }
  if (!input.token) {
    return { allow: false, status: 401, message: 'Falta el token de sesión' }
  }
  const role = input.payload?.role
  if (input.tokenError || (role !== 'admin' && role !== 'manager')) {
    return { allow: false, status: 401, message: 'El token no es válido' }
  }
  if (input.mutation && role !== 'admin') {
    return {
      allow: false,
      status: 403,
      message: 'No tiene permiso para modificar el catálogo',
    }
  }
  return { allow: true, role, username: input.payload?.sub ?? '' }
}

export function isMutationRequest(method: string, path: string): boolean {
  const normalized = method.toUpperCase()
  if (normalized !== 'GET' && normalized !== 'HEAD' && normalized !== 'OPTIONS') return true
  return path.split('?')[0].endsWith('/delete')
}

const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

export function isRealUtcIso(value: string): boolean {
  if (!UTC_ISO.test(value)) return false
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return false
  return parsed.toISOString().replace(/\.\d{3}Z$/, 'Z') === value
}

export function nowUtcIso(date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z')
}
