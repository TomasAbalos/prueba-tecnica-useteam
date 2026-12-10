import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AgentsService } from '../services/agents.service';

@ApiTags('Agente de Voz (Ana)')
@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Get('status')
  @ApiOperation({
    summary: 'Devuelve el estado de configuración del agente de voz Ana',
  })
  @ApiResponse({ status: 200, description: 'Metadatos seguros del agente' })
  getStatus() {
    return this.agentsService.getStatus();
  }

  @Get('signed-url')
  @ApiOperation({
    summary:
      'Genera una signed_url temporal de ElevenLabs para conectar con Ana sin exponer la API key',
  })
  @ApiResponse({
    status: 200,
    description: 'Signed URL generada correctamente',
  })
  @ApiResponse({
    status: 503,
    description: 'ELEVENLABS_API_KEY no configurada',
  })
  getSignedUrl() {
    return this.agentsService.getSignedUrl();
  }
}
