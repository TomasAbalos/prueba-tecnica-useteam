import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Verifica el estado de salud del servicio' })
  @ApiResponse({ status: 200, description: 'Servicio operativo' })
  check() {
    return {
      status: 'ok',
      service: 'incidencias-backend',
      timestamp: new Date().toISOString(),
    };
  }
}
