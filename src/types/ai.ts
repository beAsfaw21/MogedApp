import type { SimulationConfig, SignalMeasurements } from './simulation';

export type AIProviderId = 'gemini' | 'openai' | 'anthropic' | 'local-llm';

export type ExplanationLevel = 'beginner' | 'intermediate' | 'advanced';

export interface AITopicContext {
  subjectId: string;
  chapterId: string;
  chapterTitle: string;
  topicId?: string;
  topicTitle?: string;
  equationIds?: string[];
}

export interface AISimulationContext {
  config: SimulationConfig;
  measurements: SignalMeasurements;
}

export interface AITutorRequest {
  intent:
    | 'explain-concept'
    | 'explain-equation'
    | 'interpret-simulation'
    | 'guided-hint'
    | 'generate-practice';
  level: ExplanationLevel;
  userPrompt: string;
  topicContext: AITopicContext;
  simulationContext?: AISimulationContext;
}

export interface AITutorResponse {
  status: 'unconfigured-milestone-5' | 'ready' | 'error';
  provider: AIProviderId;
  answerMarkdown: string;
  groundedReferences: string[];
  suggestedNextActions: string[];
}

export interface AITutorClient {
  readonly isLiveEnabled: boolean;
  readonly activeProvider: AIProviderId;
  buildContextPayload(request: AITutorRequest): Record<string, unknown>;
  requestGuidance(request: AITutorRequest): Promise<AITutorResponse>;
}
