import { Module } from '@nestjs/common';
import { ElevenLabsClient } from './clients/elevenlabs.client';
import { AgentsController } from './controllers/agents.controller';
import { AgentsService } from './services/agents.service';

@Module({
  controllers: [AgentsController],
  providers: [ElevenLabsClient, AgentsService],
  exports: [AgentsService],
})
export class AgentsModule {}
