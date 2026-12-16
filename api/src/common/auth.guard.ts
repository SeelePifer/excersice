import { CanActivate, ExecutionContext, HttpException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { decideAccess, isMutationRequest } from '../catalog/rules'
import { readToken } from '../catalog/jwt'
import { IS_PUBLIC } from './public.decorator'

type RequestWithUser = {
  method: string
  originalUrl?: string
  url: string
  body?: unknown
  header: (name: string) => string | undefined
  user?: { username: string; role: 'admin' | 'manager' }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const request = context.switchToHttp().getRequest<RequestWithUser>()
    const secretHeader = request.header('x-jwt-secret')
    const secret = secretHeader?.trim() ? secretHeader : undefined
    const path = request.originalUrl ?? request.url
    const mutation = isMutationRequest(request.method, path)
    const token = mutation ? readBodyToken(request.body) : readBearer(request.header('authorization'))

    let payload: { sub?: string; role?: string } | null = null
    let tokenError = false
    if (secret && token) {
      try {
        payload = readToken(token, secret)
      } catch {
        tokenError = true
      }
    }

    const decision = decideAccess({ secret, token, mutation, payload, tokenError })
    if (!decision.allow) {
      throw new HttpException({ statusCode: decision.status, message: decision.message }, decision.status)
    }

    request.user = { username: decision.username, role: decision.role }
    return true
  }
}

function readBearer(header?: string): string | undefined {
  if (!header) return undefined
  const [scheme, token] = header.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token) return undefined
  return token
}

function readBodyToken(body: unknown): string | undefined {
  if (!body || typeof body !== 'object' || !('token' in body)) return undefined
  const token = (body as { token?: unknown }).token
  return typeof token === 'string' && token.length > 0 ? token : undefined
}
