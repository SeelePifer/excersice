import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { randomUUID } from 'crypto'
import { missingProductFields, nowUtcIso } from '../catalog/rules'
import { PrismaService } from '../prisma/prisma.service'
import { ProductWrite, productInclude, toProduct } from './product.mapper'

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const products = await this.prisma.product.findMany({
      include: productInclude,
      orderBy: { id: 'asc' },
    })
    return products.map(toProduct)
  }

  async findOne(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id }, include: productInclude })
    if (!product) throw new NotFoundException({ statusCode: 404, message: 'El producto no existe' })
    return toProduct(product)
  }

  async create(input: ProductWrite) {
    await this.assertWritable(input)
    await this.assertUpcAvailable(required(input.upcCode))
    const created = await this.prisma.product.create({
      data: {
        sourceKey: `manual:${randomUUID()}`,
        sourceId: null,
        ...this.fields(input),
      },
      include: productInclude,
    })
    return toProduct(created)
  }

  async update(id: number, input: ProductWrite) {
    await this.findOne(id)
    await this.assertWritable(input)
    await this.assertUpcAvailable(required(input.upcCode), id)
    const updated = await this.prisma.product.update({
      where: { id },
      data: this.fields(input),
      include: productInclude,
    })
    return toProduct(updated)
  }

  async remove(id: number) {
    await this.findOne(id)
    await this.prisma.product.delete({ where: { id } })
    return { deleted: true, id }
  }

  private async assertWritable(input: ProductWrite): Promise<void> {
    const fields = missingProductFields(input)
    if (fields.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        message: `Faltan campos obligatorios: ${fields.join(', ')}`,
        fields,
      })
    }

    const categoryCode = required(input.categoryCode)
    const subCategoryCode = required(input.subCategoryCode)
    const subcategory = await this.prisma.subcategory.findUnique({
      where: { categoryCode_code: { categoryCode, code: subCategoryCode } },
    })
    if (!subcategory) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'La subcategoría no pertenece a la categoría indicada',
        fields: ['subCategoryCode'],
      })
    }
  }

  private async assertUpcAvailable(upcCode: string, selfId?: number): Promise<void> {
    if (selfId) {
      const self = await this.prisma.product.findUnique({ where: { id: selfId } })
      if (self?.upcCode === upcCode) return
    }
    const existing = await this.prisma.product.findFirst({
      where: { upcCode, ...(selfId ? { id: { not: selfId } } : {}) },
    })
    if (!existing) return
    throw new ConflictException({
      statusCode: 409,
      message: 'El código UPC ya existe',
      fields: ['upcCode'],
    })
  }

  private fields(input: ProductWrite) {
    const stamp = nowUtcIso()
    return {
      upcDescription: input.upcDescription ?? '',
      upcCode: required(input.upcCode),
      categoryCode: required(input.categoryCode),
      subCategoryCode: required(input.subCategoryCode),
      dateAdded: input.dateAdded ?? stamp,
      updatedDate: input.updatedDate ?? stamp,
      addedBy: input.addedBy ?? '',
      modifiedBy: input.modifiedBy ?? '',
    }
  }
}

function required(value: string | undefined): string {
  return value ?? ''
}
