import { Controller, Get, Headers, Query, UnauthorizedException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { signToken } from '../catalog/jwt'
import { loginFailure } from '../catalog/rules'
import { Public } from '../common/public.decorator'

@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('login')
  async login(
    @Query('username') username = '',
    @Query('password') password = '',
    @Headers('x-jwt-secret') secret?: string,
  ) {
    if (!secret) {
      throw new UnauthorizedException({ statusCode: 401, message: 'Falta el header X-Jwt-Secret' })
    }

    const user = username
      ? await this.prisma.user.findUnique({ where: { username } })
      : null
    const failure = loginFailure(user, password)
    if (failure || !user) {
      throw new UnauthorizedException({ statusCode: 401, message: failure ?? 'El usuario no existe' })
    }
    if (user.role !== 'admin' && user.role !== 'manager') {
      throw new UnauthorizedException({ statusCode: 401, message: 'El token no es válido' })
    }

    return {
      accessToken: signToken({ sub: user.username, role: user.role }, secret),
    }
  }
}
