import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ElevenLabsClientToolDefinition,
  VoiceAgentDefinition,
} from '../definitions/ana.definition';

export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
}

export interface ElevenLabsToolSummary {
  id: string;
  tool_config?: {
    name?: string;
    type?: string;
  };
}

export interface ElevenLabsAgentSummary {
  agent_id: string;
  name: string;
}

const PLACEHOLDER_API_KEY = 'your_elevenlabs_api_key_here';

function extractUpstreamErrorMessage(parsed: unknown): string | null {
  if (typeof parsed === 'string' && parsed.trim()) {
    return parsed.trim();
  }
  if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message.trim();
    }
    if (record.detail && typeof record.detail === 'object') {
      const detail = record.detail as Record<string, unknown>;
      if (typeof detail.message === 'string' && detail.message.trim()) {
        return detail.message.trim();
      }
    } else if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail.trim();
    }
  }
  return null;
}

@Injectable()
export class ElevenLabsClient {
  private static readonly BASE_URL = 'https://api.elevenlabs.io/v1';
  private static readonly REQUEST_TIMEOUT_MS = 15_000;
  private readonly logger = new Logger(ElevenLabsClient.name);

  constructor(private readonly configService: ConfigService) {}

  getApiKey(): string | undefined {
    return this.configService.get<string>('ELEVENLABS_API_KEY')?.trim();
  }

  isConfigured(): boolean {
    const apiKey = this.getApiKey();
    return Boolean(apiKey && apiKey !== PLACEHOLDER_API_KEY);
  }

  private requireApiKey(): string {
    const apiKey = this.getApiKey();
    if (!apiKey || apiKey === PLACEHOLDER_API_KEY) {
      throw new ServiceUnavailableException(
        'ELEVENLABS_API_KEY no está configurada en el backend.',
      );
    }
    return apiKey;
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const apiKey = this.requireApiKey();
    const url = `${ElevenLabsClient.BASE_URL}${path}`;
    const method = init.method ?? 'GET';

    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        signal:
          init.signal ??
          AbortSignal.timeout(ElevenLabsClient.REQUEST_TIMEOUT_MS),
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');
      this.logger.error(
        `ElevenLabs network error on ${method} ${path}: ${error instanceof Error ? error.message : String(error)}`,
      );
      if (isTimeout) {
        throw new GatewayTimeoutException(
          'Tiempo de espera agotado al comunicarse con ElevenLabs.',
        );
      }
      throw new BadGatewayException(
        'No se pudo establecer conexión con el servicio de ElevenLabs.',
      );
    }

    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    }

    if (!response.ok) {
      this.logger.error(
        `ElevenLabs API error (${response.status}) on ${method} ${path}: ${rawText}`,
      );
      const upstreamDetail = extractUpstreamErrorMessage(parsed);
      throw new BadGatewayException(
        upstreamDetail
          ? `Error de ElevenLabs (${response.status}): ${upstreamDetail}`
          : `Error comunicándose con ElevenLabs (HTTP ${response.status}).`,
      );
    }

    return parsed as T;
  }

  private buildClientToolPayload(tool: ElevenLabsClientToolDefinition) {
    return {
      tool_config: {
        type: 'client',
        name: tool.name,
        description: tool.description,
        expects_response: tool.expectsResponse,
        parameters: tool.parameters,
      },
    };
  }

  async listVoices(): Promise<ElevenLabsVoice[]> {
    const res = await this.request<{ voices?: ElevenLabsVoice[] }>('/voices');
    return res.voices ?? [];
  }

  async listTools(): Promise<ElevenLabsToolSummary[]> {
    const res = await this.request<{ tools?: ElevenLabsToolSummary[] }>(
      '/convai/tools',
    );
    return res.tools ?? [];
  }

  async createClientTool(
    tool: ElevenLabsClientToolDefinition,
  ): Promise<{ id: string }> {
    return this.request<{ id: string }>('/convai/tools', {
      method: 'POST',
      body: JSON.stringify(this.buildClientToolPayload(tool)),
    });
  }

  async updateClientTool(
    toolId: string,
    tool: ElevenLabsClientToolDefinition,
  ): Promise<{ id: string }> {
    return this.request<{ id: string }>(`/convai/tools/${toolId}`, {
      method: 'PATCH',
      body: JSON.stringify(this.buildClientToolPayload(tool)),
    });
  }

  async listAgents(): Promise<ElevenLabsAgentSummary[]> {
    const res = await this.request<{ agents?: ElevenLabsAgentSummary[] }>(
      '/convai/agents',
    );
    return res.agents ?? [];
  }

  private buildAgentPayload(
    definition: VoiceAgentDefinition,
    voiceId: string,
    toolIds: string[],
  ) {
    return {
      name: definition.name,
      conversation_config: {
        agent: {
          first_message: definition.firstMessage,
          language: definition.language,
          prompt: {
            prompt: definition.systemPrompt,
            llm: definition.llmModel,
            temperature: definition.temperature,
            tool_ids: toolIds,
          },
        },
        tts: {
          model_id: definition.ttsModelId,
          voice_id: voiceId,
        },
        conversation: {
          client_events: [
            'audio',
            'interruption',
            'user_transcript',
            'agent_response',
            'agent_response_correction',
            'internal_tentative_agent_response',
            'agent_tool_response',
          ],
        },
      },
    };
  }

  async createAgent(
    definition: VoiceAgentDefinition,
    voiceId: string,
    toolIds: string[],
  ): Promise<{ agent_id: string }> {
    return this.request<{ agent_id: string }>('/convai/agents/create', {
      method: 'POST',
      body: JSON.stringify(
        this.buildAgentPayload(definition, voiceId, toolIds),
      ),
    });
  }

  async updateAgent(
    agentId: string,
    definition: VoiceAgentDefinition,
    voiceId: string,
    toolIds: string[],
  ): Promise<{ agent_id: string }> {
    return this.request<{ agent_id: string }>(`/convai/agents/${agentId}`, {
      method: 'PATCH',
      body: JSON.stringify(
        this.buildAgentPayload(definition, voiceId, toolIds),
      ),
    });
  }

  async getSignedUrl(agentId: string): Promise<{ signed_url: string }> {
    const params = new URLSearchParams({ agent_id: agentId });
    return this.request<{ signed_url: string }>(
      `/convai/conversation/get-signed-url?${params.toString()}`,
    );
  }
}
