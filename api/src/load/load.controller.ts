import { Controller, Post } from '@nestjs/common'
import { Public } from '../common/public.decorator'
import { LoadService } from './load.service'

@Controller()
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  @Public()
  @Post('load')
  load() {
    return this.loadService.load()
  }
}
