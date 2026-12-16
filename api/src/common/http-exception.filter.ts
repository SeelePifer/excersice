import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common'

type JsonResponse = {
  status: (code: number) => { json: (body: unknown) => void }
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<JsonResponse>()

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const body = exception.getResponse()
      if (typeof body === 'string') {
        response.status(status).json({ statusCode: status, message: body })
        return
      }
      response.status(status).json(body)
      return
    }

    const error = exception instanceof Error ? exception : new Error(String(exception))
    response.status(500).json({
      statusCode: 500,
      message: error.message,
      detail: error.stack ?? error.message,
    })
  }
}
