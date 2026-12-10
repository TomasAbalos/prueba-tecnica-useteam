import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ElevenLabsClient,
  ElevenLabsVoice,
} from '../clients/elevenlabs.client';
import { ANA_AGENT_DEFINITION } from '../definitions/ana.definition';

export interface ProvisionedAgentResult {
  agentId: string;
  voiceId: string;
  voiceName?: string;
  toolIds: string[];
  action: 'created' | 'updated';
}

export interface SignedUrlResult {
  signedUrl: string;
  agentId: string;
  agentName: string;
}

const PREFERRED_FEMALE_VOICE_NAMES = [
  'laura',
  'sarah',
  'matilda',
  'aria',
  'jessica',
  'charlotte',
  'alice',
  'lily',
  'bella',
  'rachel',
];

@Injectable()
export class AgentsService {
  private readonly logger = new Logger(AgentsService.name);
  private resolvedAgentId: string | null = null;
  private provisioningPromise: Promise<ProvisionedAgentResult> | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly elevenLabsClient: ElevenLabsClient,
  ) {
    const envAgentId = this.configService
      .get<string>('ELEVENLABS_AGENT_ID')
      ?.trim();
    if (envAgentId) {
      this.resolvedAgentId = envAgentId;
    }
  }

  getStatus() {
    const apiKey = this.elevenLabsClient.getApiKey();
    const hasApiKey = Boolean(
      apiKey && apiKey !== 'your_elevenlabs_api_key_here',
    );

    return {
      configured: hasApiKey,
      hasAgentId: Boolean(this.resolvedAgentId),
      agentName: ANA_AGENT_DEFINITION.name,
      language: ANA_AGENT_DEFINITION.language,
      models: {
        llm: ANA_AGENT_DEFINITION.llmModel,
        tts: ANA_AGENT_DEFINITION.ttsModelId,
      },
    };
  }

  pickBestSpanishVoice(voices: ElevenLabsVoice[]): ElevenLabsVoice | undefined {
    if (voices.length === 0) {
      return undefined;
    }

    const isFemale = (voice: ElevenLabsVoice) =>
      voice.labels?.gender?.toLowerCase() === 'female';

    const hasSpanishHint = (voice: ElevenLabsVoice) => {
      const haystack = [
        voice.name,
        voice.labels?.accent,
        voice.labels?.language,
        voice.labels?.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        haystack.includes('spanish') ||
        haystack.includes('español') ||
        haystack.includes('latin') ||
        haystack.includes('argentin') ||
        haystack.includes('mexic') ||
        haystack.includes('colomb')
      );
    };

    const spanishFemale = voices.find((v) => isFemale(v) && hasSpanishHint(v));
    if (spanishFemale) return spanishFemale;

    const anySpanish = voices.find((v) => hasSpanishHint(v));
    if (anySpanish) return anySpanish;

    for (const preferredName of PREFERRED_FEMALE_VOICE_NAMES) {
      const matched = voices.find((v) =>
        v.name.toLowerCase().includes(preferredName),
      );
      if (matched) return matched;
    }

    return voices.find(isFemale) ?? voices[0];
  }

  private async resolveVoice(): Promise<{ voiceId: string; voiceName?: string }> {
    const configuredVoiceId = this.configService
      .get<string>('ELEVENLABS_VOICE_ID')
      ?.trim();
    if (configuredVoiceId) {
      return { voiceId: configuredVoiceId };
    }

    const voices = await this.elevenLabsClient.listVoices();
    const chosen = this.pickBestSpanishVoice(voices);
    if (!chosen) {
      throw new Error(
        'No se encontraron voces disponibles en la cuenta de ElevenLabs. Configurá ELEVENLABS_VOICE_ID.',
      );
    }

    return { voiceId: chosen.voice_id, voiceName: chosen.name };
  }

  async provisionAnaAgent(): Promise<ProvisionedAgentResult> {
    if (this.provisioningPromise) {
      return this.provisioningPromise;
    }

    this.provisioningPromise = this.executeProvisionAna().finally(() => {
      this.provisioningPromise = null;
    });

    return this.provisioningPromise;
  }

  private async executeProvisionAna(): Promise<ProvisionedAgentResult> {
    const existingTools = await this.elevenLabsClient.listTools();
    const toolIds: string[] = [];

    for (const toolDef of ANA_AGENT_DEFINITION.tools) {
      const matchedTool = existingTools.find(
        (t) =>
          t.tool_config?.name === toolDef.name &&
          t.tool_config?.type === 'client',
      );

      if (matchedTool) {
        await this.elevenLabsClient.updateClientTool(matchedTool.id, toolDef);
        toolIds.push(matchedTool.id);
        this.logger.log(
          `Updated ElevenLabs client tool "${toolDef.name}" (${matchedTool.id})`,
        );
      } else {
        const createdTool =
          await this.elevenLabsClient.createClientTool(toolDef);
        toolIds.push(createdTool.id);
        this.logger.log(
          `Created ElevenLabs client tool "${toolDef.name}" (${createdTool.id})`,
        );
      }
    }

    const { voiceId, voiceName } = await this.resolveVoice();

    let targetAgentId = this.resolvedAgentId;
    if (!targetAgentId) {
      const existingAgents = await this.elevenLabsClient.listAgents();
      const matchedAgent = existingAgents.find(
        (agent) => agent.name === ANA_AGENT_DEFINITION.name,
      );
      if (matchedAgent) {
        targetAgentId = matchedAgent.agent_id;
      }
    }

    if (targetAgentId) {
      await this.elevenLabsClient.updateAgent(
        targetAgentId,
        ANA_AGENT_DEFINITION,
        voiceId,
        toolIds,
      );
      this.resolvedAgentId = targetAgentId;
      this.logger.log(`Updated ElevenLabs agent Ana (${targetAgentId})`);
      return {
        agentId: targetAgentId,
        voiceId,
        voiceName,
        toolIds,
        action: 'updated',
      };
    }

    const created = await this.elevenLabsClient.createAgent(
      ANA_AGENT_DEFINITION,
      voiceId,
      toolIds,
    );
    this.resolvedAgentId = created.agent_id;
    this.logger.log(`Created ElevenLabs agent Ana (${created.agent_id})`);

    return {
      agentId: created.agent_id,
      voiceId,
      voiceName,
      toolIds,
      action: 'created',
    };
  }

  async getSignedUrl(): Promise<SignedUrlResult> {
    if (!this.resolvedAgentId) {
      this.logger.log(
        'ELEVENLABS_AGENT_ID no definido; provisionando/localizando a Ana automáticamente...',
      );
      const provisioned = await this.provisionAnaAgent();
      this.resolvedAgentId = provisioned.agentId;
    }

    const { signed_url } = await this.elevenLabsClient.getSignedUrl(
      this.resolvedAgentId,
    );

    return {
      signedUrl: signed_url,
      agentId: this.resolvedAgentId,
      agentName: ANA_AGENT_DEFINITION.name,
    };
  }
}
