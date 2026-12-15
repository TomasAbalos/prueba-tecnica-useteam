import { Module } from '@nestjs/common';
import { AgentsController } from './agents.controller';
import { AgentsService } from './agents.service';
import { ElevenLabsClient } from './clients/elevenlabs.client';

@Module({
  controllers: [AgentsController],
  providers: [ElevenLabsClient, AgentsService],
  exports: [AgentsService],
})
export class AgentsModule {}
