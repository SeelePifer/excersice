import './load-env'
import { PrismaClient } from '@prisma/client'
import { LoadService } from './load/load.service'
import { PrismaService } from './prisma/prisma.service'

async function main(): Promise<void> {
  const prisma = new PrismaClient()
  await prisma.$connect()
  const service = new LoadService(prisma as unknown as PrismaService)
  const summary = await service.load()
  console.log(JSON.stringify(summary, null, 2))
  await prisma.$disconnect()
}

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.stack ?? error.message : String(error)
  console.error(message)
  process.exitCode = 1
})
