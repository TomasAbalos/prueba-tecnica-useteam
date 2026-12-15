import { Logger, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { validateEnv } from '../../../config/env.validation';
import { AgentsModule } from '../agents.module';
import { ANA_AGENT_DEFINITION } from '../definitions/ana.definition';
import { AgentsService } from '../services/agents.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
      validate: validateEnv,
    }),
    AgentsModule,
  ],
})
class AgentSetupCliModule {}

async function main() {
  const logger = new Logger('AgentSetup');
  const app = await NestFactory.createApplicationContext(AgentSetupCliModule);

  try {
    const agentsService = app.get(AgentsService);
    const result = await agentsService.provisionAnaAgent();

    logger.log('====================================================');
    logger.log(`Agente Ana ${result.action === 'created' ? 'CREADO' : 'ACTUALIZADO'} con éxito`);
    logger.log(`Agent ID : ${result.agentId}`);
    logger.log(`Voice ID : ${result.voiceId}${result.voiceName ? ` (${result.voiceName})` : ''}`);
    logger.log(`LLM      : ${ANA_AGENT_DEFINITION.llmModel}`);
    logger.log(`TTS      : ${ANA_AGENT_DEFINITION.ttsModelId}`);
    logger.log(`Idioma   : ${ANA_AGENT_DEFINITION.language}`);
    logger.log(`Tools    : ${result.toolIds.join(', ')}`);
    logger.log('----------------------------------------------------');
    logger.log(`Agregá en tu .env: ELEVENLABS_AGENT_ID=${result.agentId}`);
    logger.log('====================================================');
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  const logger = new Logger('AgentSetup');
  logger.error(
    'Error al configurar el agente Ana en ElevenLabs',
    error instanceof Error ? error.stack : String(error),
  );
  process.exit(1);
});
