# MogedLab AI Tutor Integration Strategy (Milestone 5)

Live AI provider calls are intentionally deferred until Milestone 5 so that curriculum modeling, mathematical accuracy, and simulation engines remain deterministic and verifiable first.

## Architectural Boundaries Prepared in Milestone 1

1. **Shared Types (`src/types/ai.ts`)**:
   - `AITutorRequest`: Encapsulates `intent`, `level` (`beginner | intermediate | advanced`), `topicContext` (subject, chapter, topic, equation IDs), and `simulationContext` (active `SimulationConfig` + measured `SignalMeasurements`).
   - `AITutorClient`: Provider-independent client interface (`gemini | openai | anthropic | local-llm`).
2. **Client Boundary (`src/services/ai/aiTutorService.ts`)**:
   - Builds grounded JSON context payloads from live curriculum metadata and numerical simulation readouts.
   - Contains **zero API keys** in frontend code.
3. **Future Server Proxy (`/api/ai-tutor`)**:
   - When Milestone 5 is enabled, an Express route in `server.ts` will read provider credentials from server-side environment variables, ground responses in approved chapter markdown/equations, and stream responses back to `aiTutorService`.
   - Scientific calculations will continue to execute exclusively in `src/simulation-engine/`—the AI Tutor interprets results rather than fabricating numbers.
