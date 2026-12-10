import { httpRequest } from '../../../shared/api/httpClient';

export interface AgentStatusResponse {
  configured: boolean;
  hasAgentId: boolean;
  agentName: string;
  language: string;
  models: {
    llm: string;
    tts: string;
  };
}

export interface SignedUrlResponse {
  signedUrl: string;
  agentId: string;
  agentName: string;
}

export const agentsApi = {
  getStatus: () => httpRequest<AgentStatusResponse>('/agents/status'),
  getSignedUrl: () => httpRequest<SignedUrlResponse>('/agents/signed-url'),
};
