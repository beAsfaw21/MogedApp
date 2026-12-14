import type {
  AIProviderId,
  AITutorClient,
  AITutorRequest,
  AITutorResponse,
} from '../../types/ai';

/**
 * Provider-independent AI Tutor service boundary.
 *
 * IMPORTANT (Milestone 1 Architecture):
 * Live LLM inference is intentionally deferred to Milestone 5.
 * No API keys or external AI network calls are placed in frontend code.
 * When Milestone 5 is activated, this client delegates `requestGuidance`
 * to a secure backend endpoint (`/api/ai-tutor`) supporting configurable providers.
 */
class MilestonePlaceholderAITutorClient implements AITutorClient {
  public readonly isLiveEnabled = false;
  public readonly activeProvider: AIProviderId = 'gemini';

  public buildContextPayload(request: AITutorRequest): Record<string, unknown> {
    return {
      schemaVersion: '1.0',
      providerTarget: this.activeProvider,
      intent: request.intent,
      explanationLevel: request.level,
      curriculumGrounding: {
        subjectId: request.topicContext.subjectId,
        chapterId: request.topicContext.chapterId,
        chapterTitle: request.topicContext.chapterTitle,
        topicId: request.topicContext.topicId ?? null,
        topicTitle: request.topicContext.topicTitle ?? null,
        equationIds: request.topicContext.equationIds ?? [],
      },
      simulationSnapshot: request.simulationContext
        ? {
            source: request.simulationContext.config.source,
            txRx: request.simulationContext.config.txRx,
            channel: request.simulationContext.config.channel,
            measuredMetrics: {
              preDetectionSnrDb: Number(
                request.simulationContext.measurements.preDetectionSnrDb.toFixed(2)
              ),
              postDetectionSnrDb: Number(
                request.simulationContext.measurements.postDetectionSnrDb.toFixed(2)
              ),
              carsonBandwidthHz: Number(
                request.simulationContext.measurements.carsonBandwidthHz.toFixed(1)
              ),
              isOverModulated:
                request.simulationContext.measurements.isOverModulated,
            },
          }
        : null,
      prompt: request.userPrompt,
    };
  }

  public async requestGuidance(request: AITutorRequest): Promise<AITutorResponse> {
    return {
      status: 'unconfigured-milestone-5',
      provider: this.activeProvider,
      answerMarkdown:
        'The AI Tutor engine is scheduled for Milestone 5. Its structured context boundary is already active and ready to ground explanations in your active chapter and simulation parameters.',
      groundedReferences: [
        request.topicContext.chapterTitle,
        ...(request.topicContext.topicTitle ? [request.topicContext.topicTitle] : []),
      ],
      suggestedNextActions: [
        'Explore the interactive simulation parameters directly in the Laboratory.',
        'Review the KaTeX derivations and physical interpretations in the active chapter.',
      ],
    };
  }
}

export const aiTutorService: AITutorClient = new MilestonePlaceholderAITutorClient();
