import type { ChapterModule, ContentStatus, SubjectModule } from '../../types/curriculum';
import { digitalCommunicationsSubject } from '../subjects/digitalCommunications';
import { chapter1Signals } from '../chapters/chapter1Signals';
import { chapter2AM, chapter3Angle, chapter4Noise } from '../chapters/chapter2to4';
import { chapter5DigitalMod, chapter6DigitalRx, chapter7Networks } from '../chapters/futureChapters';

/**
 * Expandable Subject & Chapter Registry.
 * Adding Chapter 8+ or another ECE subject only requires importing the module
 * and appending it to the arrays below—no hardcoded chapter counts in UI components.
 */
const SUBJECTS_REGISTRY: SubjectModule[] = [
  digitalCommunicationsSubject,
];

const CHAPTERS_REGISTRY: ChapterModule[] = [
  chapter1Signals,
  chapter2AM,
  chapter3Angle,
  chapter4Noise,
  chapter5DigitalMod,
  chapter6DigitalRx,
  chapter7Networks,
];

export function getAllSubjects(): SubjectModule[] {
  return SUBJECTS_REGISTRY;
}

export function getSubjectById(subjectId: string): SubjectModule | undefined {
  return SUBJECTS_REGISTRY.find((s) => s.id === subjectId);
}

export function getAllChapters(): ChapterModule[] {
  return [...CHAPTERS_REGISTRY].sort((a, b) => a.number - b.number);
}

export function getChaptersByStatus(status?: ContentStatus | 'all'): ChapterModule[] {
  const all = getAllChapters();
  if (!status || status === 'all') return all;
  return all.filter((c) => c.status === status);
}

export function getChapterById(chapterId: string): ChapterModule | undefined {
  return CHAPTERS_REGISTRY.find((c) => c.id === chapterId);
}

export function getCurriculumSummary() {
  const all = getAllChapters();
  return {
    subjectCount: SUBJECTS_REGISTRY.length,
    totalChapters: all.length,
    publishedChapters: all.filter((c) => c.status === 'published').length,
    plannedChapters: all.filter((c) => c.status === 'planned').length,
    totalTopics: all
      .filter((c) => c.status === 'published')
      .reduce((acc, ch) => acc + ch.topics.length, 0),
  };
}
