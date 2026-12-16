import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common'
import { ProductWrite } from './product.mapper'
import { ProductsService } from './products.service'

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list() {
    return this.products.list()
  }

  @Get(':id/delete')
  remove(@Param('id') id: string) {
    return this.products.remove(parseId(id))
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.products.findOne(parseId(id))
  }

  @Post()
  create(@Body() body: ProductWrite) {
    return this.products.create(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: ProductWrite) {
    return this.products.update(parseId(id), body)
  }

  @Patch(':id')
  patch(@Param('id') id: string, @Body() body: ProductWrite) {
    return this.products.update(parseId(id), body)
  }
}

function parseId(raw: string): number {
  if (!/^\d+$/.test(raw)) return -1
  return Number(raw)
}
