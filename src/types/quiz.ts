import type { DifficultyLevel } from './curriculum';
import type { ApplicationExperimentId } from './experiments';

export type QuizQuestionType =
  | 'conceptual'
  | 'numerical'
  | 'waveform-interpretation'
  | 'engineering-scenario'
  | 'simulation-prediction';

export type QuizVisualKind =
  | 'square-gibbs'
  | 'rect-sinc-spectrum'
  | 'impulse-response-causal'
  | 'hilbert-quadrature'
  | 'am-normal-envelope'
  | 'am-overmod-envelope'
  | 'dsb-sc-spectrum'
  | 'ssb-usb-spectrum'
  | 'vsb-filter-shape'
  | 'am-vs-fm-envelope'
  | 'fm-bessel-null'
  | 'superhet-image-spectrum'
  | 'awgn-psd-bandpass'
  | 'fm-threshold-knee'
  | 'pre-emphasis-curve';

export interface QuizVisualSpec {
  kind: QuizVisualKind;
  caption: string;
  altText: string;
}

export interface QuizStudyLink {
  label: string;
  chapterId: string;
  topicId?: string;
  sectionId?: string;
}

export type QuizSectionScope =
  | 'section-concepts'
  | 'section-equations'
  | 'section-simulation';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  difficulty: DifficultyLevel;
  sectionScope?: QuizSectionScope;
  prompt: string;
  equationLatex?: string;
  visual?: QuizVisualSpec;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  keyPrinciple?: string;
  equationHighlightLatex?: string;
  studyLink?: QuizStudyLink;
}

export type QuizContextType = 'section' | 'topic' | 'experiment';

export interface QuizModule {
  id: string;
  contextType: QuizContextType;
  chapterId?: string;
  topicId?: string;
  sectionId?: QuizSectionScope;
  experimentId?: ApplicationExperimentId;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  questions: QuizQuestion[];
}

export interface QuizBestResult {
  score: number;
  total: number;
  percentage: number;
  completedAt: number;
}

export type QuizProgressMap = Record<string, QuizBestResult>;
