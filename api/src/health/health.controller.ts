import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { Public } from '../common/public.decorator'
import { PrismaService } from '../prisma/prisma.service'

@Controller()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('health')
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`
      return { status: 'ok', api: 'up', database: 'up' }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new ServiceUnavailableException({
        statusCode: 503,
        status: 'error',
        api: 'up',
        database: 'down',
        message: 'La base de datos no responde',
        detail,
      })
    }
  }
}
