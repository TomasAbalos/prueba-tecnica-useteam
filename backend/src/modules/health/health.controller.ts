import {
  Controller,
  Get,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    @Optional()
    @InjectConnection()
    private readonly connection?: Connection,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Verifica el estado de salud del servicio y la base de datos' })
  @ApiResponse({ status: 200, description: 'Servicio operativo' })
  @ApiResponse({ status: 503, description: 'Base de datos no disponible' })
  check() {
    const dbReady =
      this.connection === undefined ? true : this.connection.readyState === 1;

    if (!dbReady) {
      throw new ServiceUnavailableException(
        'La conexión con MongoDB no está disponible.',
      );
    }

    return {
      status: 'ok',
      service: 'incidencias-backend',
      database: this.connection ? 'up' : 'not_configured',
      timestamp: new Date().toISOString(),
    };
  }
}
