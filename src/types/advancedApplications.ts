import type { SignalFlowNode } from './beginnerApplications';

export type ReferenceCategory =
  | 'standard'
  | 'textbook'
  | 'simplified-model'
  | 'emerging-research';

export interface AdvancedChapterTopicLink {
  chapterId: string;
  topicId: string;
  equationId?: string;
  label: string;
}

export interface AdvancedApplicationObjective {
  id: string;
  code: string;
  statement: string;
  bloomVerb: string;
}

export interface AdvancedArchitectureBlock {
  block: string;
  stage: string;
  role: string;
  keyMetricOrSpec: string;
}

export interface AdvancedEngineeringPrinciple {
  id: string;
  title: string;
  explanation: string;
  chapterLinks: AdvancedChapterTopicLink[];
}

export interface AdvancedEquationEntry {
  id: string;
  name: string;
  latex: string;
  variables: Array<{
    symbol: string;
    meaning: string;
    unit: string;
  }>;
  assumptions: string[];
  whenToUse: string;
  physicalInterpretation: string;
}

export interface AdvancedSystemComparisonTable {
  title: string;
  subtitle: string;
  columns: string[];
  rows: Array<{
    criterion: string;
    values: string[];
  }>;
}

export interface AdvancedWorkedExample {
  id: string;
  title: string;
  problemStatement: string;
  given: string[];
  required: string;
  equationLatex: string;
  substitutionLatex: string;
  intermediateSteps: string[];
  finalAnswer: string;
  engineeringInterpretation: string;
}

export interface AdvancedDesignChallenge {
  id: string;
  title: string;
  scenario: string;
  requirements: string[];
  hints: string[];
  workedSolution: string[];
  justificationSummary: string;
}

export interface AdvancedInteractiveExperimentGuide {
  id: string;
  title: string;
  objective: string;
  controlsUsed: string[];
  computedMetrics: string[];
  simplifiedAssumptions: string[];
  observationPrompts: string[];
}

export interface AdvancedAssessmentQuestion {
  id: string;
  category:
    | 'conceptual'
    | 'numerical'
    | 'design-decision'
    | 'interpretation'
    | 'misconception';
  prompt: string;
  equationLatex?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AdvancedReferenceEntry {
  title: string;
  source: string;
  category: ReferenceCategory;
  scopeNote: string;
}

export interface AdvancedApplicationGuide {
  applicationId: string;
  overview: {
    whatItDoes: string;
    whereUsed: string[];
    whyItMatters: string;
    whatStudentsLearn: string;
  };
  objectives: AdvancedApplicationObjective[];
  architecture: {
    flowNodes: SignalFlowNode[];
    blockRoles: AdvancedArchitectureBlock[];
    domainDistinctions: Array<{
      title: string;
      detail: string;
    }>;
  };
  engineeringPrinciples: AdvancedEngineeringPrinciple[];
  equations: AdvancedEquationEntry[];
  systemComparison: AdvancedSystemComparisonTable;
  workedExamples: AdvancedWorkedExample[];
  designChallenges: AdvancedDesignChallenge[];
  interactiveExperiments: AdvancedInteractiveExperimentGuide[];
  knowledgeCheck: AdvancedAssessmentQuestion[];
  references: AdvancedReferenceEntry[];
}
