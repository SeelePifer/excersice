import { Controller, Get, NotFoundException, Param } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const categories = await this.prisma.category.findMany({
      orderBy: { code: 'asc' },
      include: { subcategories: { orderBy: { code: 'asc' } } },
    })
    return categories.map((category) => ({
      code: category.code,
      name: category.name,
      subcategories: category.subcategories.map((subcategory) => ({
        code: subcategory.code,
        name: subcategory.name,
      })),
    }))
  }

  @Get(':categoryCode/subcategories')
  async subcategories(@Param('categoryCode') categoryCode: string) {
    const category = await this.prisma.category.findUnique({
      where: { code: categoryCode },
      include: { subcategories: { orderBy: { code: 'asc' } } },
    })
    if (!category) {
      throw new NotFoundException({ statusCode: 404, message: 'La categoría no existe' })
    }
    return category.subcategories.map((subcategory) => ({
      code: subcategory.code,
      name: subcategory.name,
      categoryCode: subcategory.categoryCode,
    }))
  }
}
