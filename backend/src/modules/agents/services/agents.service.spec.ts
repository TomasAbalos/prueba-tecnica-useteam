import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { ElevenLabsClient } from '../clients/elevenlabs.client';
import { ANA_AGENT_DEFINITION } from '../definitions/ana.definition';
import { AgentsService } from './agents.service';

describe('AgentsService', () => {
  let service: AgentsService;
  let elevenLabsClient: jest.Mocked<ElevenLabsClient>;
  let configValues: Record<string, string | undefined>;

  const buildService = async (env: Record<string, string | undefined> = {}) => {
    configValues = env;

    const clientMock: Partial<jest.Mocked<ElevenLabsClient>> = {
      getApiKey: jest.fn(() => configValues.ELEVENLABS_API_KEY),
      isConfigured: jest.fn(() =>
        Boolean(
          configValues.ELEVENLABS_API_KEY &&
            configValues.ELEVENLABS_API_KEY !== 'your_elevenlabs_api_key_here',
        ),
      ),
      listVoices: jest.fn(),
      listTools: jest.fn(),
      createClientTool: jest.fn(),
      updateClientTool: jest.fn(),
      listAgents: jest.fn(),
      createAgent: jest.fn(),
      updateAgent: jest.fn(),
      getSignedUrl: jest.fn(),
    };

    const configMock: Partial<ConfigService> = {
      get: jest.fn((key: string) => configValues[key]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AgentsService,
        { provide: ConfigService, useValue: configMock },
        { provide: ElevenLabsClient, useValue: clientMock },
      ],
    }).compile();

    service = module.get<AgentsService>(AgentsService);
    elevenLabsClient = module.get(ElevenLabsClient);
  };

  it('should enforce required ElevenLabs models for Ana', () => {
    expect(ANA_AGENT_DEFINITION.llmModel).toBe('gemini-3.5-flash');
    expect(ANA_AGENT_DEFINITION.ttsModelId).toBe('eleven_flash_v2_5');
    expect(ANA_AGENT_DEFINITION.language).toBe('es');
    expect(ANA_AGENT_DEFINITION.tools.map((t) => t.name)).toEqual([
      'create_incident',
      'get_incident_status',
    ]);
  });

  it('should pick a female Spanish voice when available', async () => {
    await buildService();
    const chosen = service.pickBestSpanishVoice([
      { voice_id: 'v1', name: 'Adam', labels: { gender: 'male', accent: 'american' } },
      { voice_id: 'v2', name: 'Sofía', labels: { gender: 'female', accent: 'spanish' } },
      { voice_id: 'v3', name: 'Laura', labels: { gender: 'female', accent: 'american' } },
    ]);

    expect(chosen?.voice_id).toBe('v2');
  });

  it('should create tools and agent when none exist yet', async () => {
    await buildService({ ELEVENLABS_API_KEY: 'sk_test_123' });

    elevenLabsClient.listTools.mockResolvedValue([]);
    elevenLabsClient.createClientTool
      .mockResolvedValueOnce({ id: 'tool_create' })
      .mockResolvedValueOnce({ id: 'tool_status' });
    elevenLabsClient.listVoices.mockResolvedValue([
      { voice_id: 'voice_laura', name: 'Laura', labels: { gender: 'female' } },
    ]);
    elevenLabsClient.listAgents.mockResolvedValue([]);
    elevenLabsClient.createAgent.mockResolvedValue({ agent_id: 'agent_ana_1' });

    const result = await service.provisionAnaAgent();

    expect(result).toEqual({
      agentId: 'agent_ana_1',
      voiceId: 'voice_laura',
      voiceName: 'Laura',
      toolIds: ['tool_create', 'tool_status'],
      action: 'created',
    });
    expect(elevenLabsClient.createAgent).toHaveBeenCalledWith(
      ANA_AGENT_DEFINITION,
      'voice_laura',
      ['tool_create', 'tool_status'],
    );
  });

  it('should reuse configured agentId when requesting signed URL', async () => {
    await buildService({
      ELEVENLABS_API_KEY: 'sk_test_123',
      ELEVENLABS_AGENT_ID: 'agent_existing',
    });

    elevenLabsClient.getSignedUrl.mockResolvedValue({
      signed_url: 'wss://api.elevenlabs.io/v1/convai/conversation?sig=abc',
    });

    const result = await service.getSignedUrl();

    expect(result.agentId).toBe('agent_existing');
    expect(result.signedUrl).toContain('wss://api.elevenlabs.io');
    expect(elevenLabsClient.createAgent).not.toHaveBeenCalled();
  });

  it('should throw ServiceUnavailableException when no voices are available in ElevenLabs', async () => {
    await buildService({ ELEVENLABS_API_KEY: 'sk_test_123' });

    elevenLabsClient.listTools.mockResolvedValue([]);
    elevenLabsClient.createClientTool
      .mockResolvedValueOnce({ id: 'tool_create' })
      .mockResolvedValueOnce({ id: 'tool_status' });
    elevenLabsClient.listVoices.mockResolvedValue([]);

    await expect(service.provisionAnaAgent()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
