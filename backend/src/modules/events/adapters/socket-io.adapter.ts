import { INestApplicationContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { ServerOptions } from 'socket.io';
import { parseCorsOrigins } from '../../../config/cors.util';

/**
 * Adaptador Socket.IO que centraliza la configuración de CORS desde ConfigService.
 * Punto de extensión natural para conectar `@socket.io/redis-adapter` si el backend
 * escala horizontalmente a múltiples réplicas detrás de un load balancer.
 */
export class SocketIoAdapter extends IoAdapter {
  private readonly allowedOrigins: string[];

  constructor(app: INestApplicationContext) {
    super(app);
    const configService = app.get(ConfigService);
    const corsOrigin = configService.get<string>(
      'CORS_ORIGIN',
      'http://localhost:5173',
    );
    this.allowedOrigins = parseCorsOrigins(corsOrigin);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, {
      ...options,
      cors: {
        origin: this.allowedOrigins,
        credentials: true,
      },
    });
  }
}
