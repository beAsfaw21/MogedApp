import type { ApplicationExperimentId } from './experiments';

export type ContentStatus = 'published' | 'draft' | 'planned';

export type DifficultyLevel = 'foundational' | 'intermediate' | 'advanced';

export interface LearningObjective {
  id: string;
  code: string;
  statement: string;
  bloomLevel: 'understand' | 'analyze' | 'apply' | 'evaluate';
}

export interface EquationMetadata {
  id: string;
  name: string;
  latex: string;
  variables: Array<{
    symbol: string;
    meaning: string;
    unit?: string;
  }>;
  assumptions: string[];
  physicalInterpretation: string;
}

export interface DerivationStep {
  stepNumber: number;
  title: string;
  explanation: string;
  latex: string;
}

export interface ConceptBlock {
  id: string;
  title: string;
  summary: string;
  whyItExists: string;
  howItWorks: string;
  keyTakeaways: string[];
}

export interface WorkedExample {
  id: string;
  title: string;
  problemStatement: string;
  given: string[];
  steps: Array<{
    label: string;
    mathLatex?: string;
    explanation: string;
  }>;
  finalAnswer: string;
}

export interface MisconceptionItem {
  id: string;
  myth: string;
  reality: string;
  engineeringConsequence: string;
}

export interface ExerciseItem {
  id: string;
  prompt: string;
  hint: string;
  solutionSummary: string;
  difficulty: DifficultyLevel;
}

export interface AssessmentQuestion {
  id: string;
  chapterId: string;
  topicId?: string;
  type: 'multiple-choice' | 'numerical' | 'conceptual';
  prompt: string;
  equationLatex?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: DifficultyLevel;
}

export interface TopicSimulationLink {
  id: string;
  title: string;
  description: string;
  presetMode:
    | 'waveform-explorer'
    | 'fourier-gibbs'
    | 'fourier-series-complex'
    | 'fourier-transform-pulse'
    | 'hilbert-transform-lab'
    | 'hilbert-iq'
    | 'am-modulation'
    | 'dsb-sc'
    | 'ssb-usb'
    | 'vsb-modulation'
    | 'am-family-compare'
    | 'lo-phase-error'
    | 'angle-fundamentals'
    | 'bessel-carson-lab'
    | 'fm-modulation'
    | 'pm-modulation'
    | 'awgn-snr'
    | 'scheme-snr-compare'
    | 'awgn-channel-lab'
    | 'analog-noise-fom-lab'
    | 'fm-pre-de-emphasis-lab';
  defaultParams: {
    waveform?: 'sine' | 'square' | 'triangle' | 'pulse';
    frequencyHz?: number;
    amplitude?: number;
    harmonicsCount?: number;
    modulationScheme?: 'baseband' | 'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'vsb' | 'fm' | 'pm';
    demodulationScheme?: 'none' | 'envelope' | 'coherent' | 'quadrature-fm' | 'phase-pm';
    modulationIndex?: number;
    localOscPhaseErrorDeg?: number;
    carrierFreqHz?: number;
    awgnEnabled?: boolean;
    snrDb?: number;
  };
}

export interface TopicModule {
  id: string;
  slug: string;
  chapterId: string;
  order: number;
  title: string;
  status: ContentStatus;
  version: string;
  estimatedMinutes: number;
  introduction: string;
  objectives: LearningObjective[];
  prerequisites: string[];
  concepts: ConceptBlock[];
  theoryParagraphs: string[];
  equations: EquationMetadata[];
  derivations: DerivationStep[];
  visualExplanationNote: string;
  simulation?: TopicSimulationLink;
  practicalApplications: Array<{
    system: string;
    role: string;
  }>;
  workedExamples: WorkedExample[];
  misconceptions: MisconceptionItem[];
  exercises: ExerciseItem[];
  knowledgeCheck: AssessmentQuestion[];
  summary: string[];
  references: Array<{
    title: string;
    authorOrSource: string;
  }>;
}

export interface ChapterModule {
  id: string;
  subjectId: string;
  number: number;
  slug: string;
  title: string;
  subtitle: string;
  status: ContentStatus;
  version: string;
  milestone: string;
  difficulty: DifficultyLevel;
  description: string;
  prerequisites: string[];
  objectives: LearningObjective[];
  topicTitles: string[];
  topics: TopicModule[];
}

export interface SubjectModule {
  id: string;
  slug: string;
  title: string;
  code: string;
  department: string;
  status: ContentStatus;
  description: string;
  chapterIds: string[];
}

export interface EngineeringApplication {
  id: string;
  experimentId?: ApplicationExperimentId;
  title: string;
  domain: string;
  imageUrl?: string;
  summary: string;
  relatedChapterIds: string[];
  keyConcepts: string[];
  typicalParameters: Array<{
    label: string;
    value: string;
  }>;
  engineeringChallenge: string;
  systemRole: string;
  signalChainSteps?: Array<{
    stage: string;
    detail: string;
  }>;
  labPreset?: {
    title: string;
    guide: string;
    waveform: 'sine' | 'square' | 'triangle' | 'pulse';
    frequencyHz: number;
    dutyCycle?: number;
    modulation: 'baseband' | 'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'vsb' | 'fm' | 'pm';
    demodulation: 'none' | 'envelope' | 'coherent' | 'quadrature-fm' | 'phase-pm';
    amModulationIndex?: number;
    fmBeta?: number;
    pmDeviationRad?: number;
    carrierFrequencyHz?: number;
    attenuationDb?: number;
    awgnEnabled: boolean;
    snrDb: number;
    multipathEnabled?: boolean;
  };
}

export type FormulaCategory =
  | 'signals'
  | 'fourier'
  | 'hilbert'
  | 'amplitude-modulation'
  | 'angle-modulation'
  | 'noise';

export type GlossaryCategory =
  | FormulaCategory
  | 'digital-systems';

export interface ResourceLessonTarget {
  chapterId: string;
  topicId?: string;
  sectionId: string;
  label: string;
}

export type ResourceLabTarget =
  | {
      mode: 'experiment';
      experimentId: ApplicationExperimentId;
      label: string;
      description: string;
      experimentOverrides?: Record<string, unknown>;
    }
  | {
      mode: 'general-lab';
      presetKey: string;
      label: string;
      description: string;
      labPreset: NonNullable<EngineeringApplication['labPreset']> & {
        localOscPhaseErrorDeg?: number;
        harmonicsCount?: number;
        initialTab?: 'source' | 'txrx' | 'channel' | 'all';
      };
    };

export interface ResourceRelatedLinks {
  formulaIds?: string[];
  glossaryIds?: string[];
  lessonTarget?: ResourceLessonTarget;
  labTarget?: ResourceLabTarget;
  tradeoffId?: string;
  applicationId?: string;
}

export interface FormulaVariableItem {
  symbol: string;
  meaning: string;
  unit?: string;
}

export interface FormulaWorkedExampleItem {
  title: string;
  given: string[];
  steps: string[];
  finalResult: string;
}

export interface FormulaExplorerInput {
  id: string;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  description?: string;
}

export interface FormulaExplorerOutput {
  label: string;
  value: string;
  unit?: string;
  highlight?: boolean;
  statusNote?: string;
  statusTone?: 'nominal' | 'warning' | 'danger';
}

export interface FormulaExplorerModel {
  id: string;
  summary: string;
  inputs: FormulaExplorerInput[];
  compute: (values: Record<string, number>) => {
    outputs: FormulaExplorerOutput[];
    interpretation: string;
  };
}

export interface FormulaReferenceItem {
  id: string;
  chapterId: string;
  topicId: string;
  sectionId: string;
  title: string;
  category: FormulaCategory;
  latex: string;
  plainText: string;
  notes: string;
  physicalMeaning: string;
  variables: FormulaVariableItem[];
  assumptions: string[];
  practicalApplication: string;
  workedExample: FormulaWorkedExampleItem;
  commonMistakes: string[];
  lessonTarget: ResourceLessonTarget;
  labTarget: ResourceLabTarget;
  related: ResourceRelatedLinks;
  explorerId?: string;
  externalRefIds?: string[];
}

export interface GlossaryTerm {
  id: string;
  term: string;
  abbreviation?: string;
  symbol?: string;
  category: GlossaryCategory;
  chapterId: string;
  topicId?: string;
  sectionId: string;
  definition: string;
  whyItMatters: string;
  formulaLatex?: string;
  relatedTermIds: string[];
  lessonTarget: ResourceLessonTarget;
  labTarget: ResourceLabTarget;
  related: ResourceRelatedLinks;
}

export type ExternalLibraryCategory =
  | 'textbooks'
  | 'standards'
  | 'signal-processing'
  | 'mathematics'
  | 'simulation-docs'
  | 'oer';

export interface ExternalLibraryResource {
  id: string;
  title: string;
  category: ExternalLibraryCategory;
  source: string;
  accessLabel: string;
  relevantChapterOrTopic: string;
  description: string;
  url: string;
  topics: string[];
}

