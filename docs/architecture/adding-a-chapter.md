# Adding a New Chapter or Subject to MogedLab (ሞገድ)

MogedLab uses a **schema-driven curriculum registry** so new chapters (Chapters 5–7 and beyond) or entirely new ECE subjects can be added without modifying UI components or rewriting the simulation engine.

## Step 1: Create the Chapter Module

Create a new file in `src/content/chapters/` implementing `ChapterModule` from `src/types/curriculum.ts`:

```ts
import type { ChapterModule } from '../../types/curriculum';

export const chapter5DigitalMod: ChapterModule = {
  id: 'dc-ch5',
  subjectId: 'digital-communications',
  number: 5,
  slug: 'digital-signal-and-modulation',
  title: 'Digital Signal & Modulation',
  subtitle: 'Sampling, PCM, line coding, ASK, FSK, PSK, QPSK, and M-QAM constellations',
  status: 'published', // 'draft' | 'planned' | 'published'
  version: '1.0.0',
  milestone: 'Milestone 4',
  difficulty: 'intermediate',
  description: '...',
  prerequisites: ['Chapters 1–4'],
  objectives: [],
  topicTitles: [],
  topics: [], // Each topic supports all 16 reusable pedagogical sections
};
```

## Step 2: Register the Chapter

Open `src/content/registry/curriculumRegistry.ts` and append the imported chapter to `CHAPTERS_REGISTRY`.

- All directories, filters (`All`, `Published`, `Planned`), topic sidebars, formula references, and assessment pools automatically pick up registered chapters.
- If adding a new simulation mode (e.g., QAM constellation mapper or matched filter BER), add a pure calculation module under `src/simulation-engine/` with accompanying `node:test` unit tests.
