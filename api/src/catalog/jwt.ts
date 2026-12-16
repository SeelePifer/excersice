import jwt from 'jsonwebtoken'

export type SessionPayload = {
  sub: string
  role: 'admin' | 'manager'
}

export function signToken(payload: SessionPayload, secret: string): string {
  return jwt.sign(payload, secret, { algorithm: 'HS256' })
}

export function readToken(token: string, secret: string): SessionPayload {
  const decoded = jwt.verify(token, secret, {
    algorithms: ['HS256'],
    ignoreExpiration: true,
  })
  if (typeof decoded === 'string' || !decoded.sub || !decoded.role) {
    throw new Error('El token no es válido')
  }
  if (decoded.role !== 'admin' && decoded.role !== 'manager') {
    throw new Error('El token no es válido')
  }
  return { sub: String(decoded.sub), role: decoded.role }
}
