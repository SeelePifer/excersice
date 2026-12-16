import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { AuthGuard } from './common/auth.guard'
import { AuthModule } from './auth/auth.module'
import { CategoriesModule } from './categories/categories.module'
import { HealthModule } from './health/health.module'
import { LoadModule } from './load/load.module'
import { PrismaModule } from './prisma/prisma.module'
import { ProductsModule } from './products/products.module'

@Module({
  imports: [PrismaModule, AuthModule, ProductsModule, CategoriesModule, LoadModule, HealthModule],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
