export interface BeginnerGlossaryTerm {
  term: string;
  plainDefinition: string;
}

export type ParameterSourceType =
  | 'Equipment Specification'
  | 'Scenario or Geometry'
  | 'Measured Signal'
  | 'Calculated Value';

export interface BeginnerParameterGuide {
  id: string;
  fullName: string;
  abbreviation?: string;
  unit: string;
  simpleMeaning: string;
  whyItMatters: string;
  sourceType: ParameterSourceType;
  howObtained: string;
  formulaLatex?: string;
  formulaVariables?: Array<{ symbol: string; meaning: string; unit: string }>;
  numericalExampleSteps: string[];
  numericalExampleResult: string;
  effectIfIncreased: string;
  effectIfDecreased: string;
  simulationEffect: string;
}

export interface BeginnerRealWorldUse {
  place: string;
  explanation: string;
}

export interface SignalFlowNode {
  id: string;
  label: string;
  sublabel: string;
}

export interface BeginnerSystemComponent {
  name: string;
  plainRole: string;
}

export interface RecommendedStartingMethod {
  methodName: string;
  introductoryNote: string;
  problemItSolves: string;
  howItWorksSimple: string;
  whySuitableForBeginners: string;
  advantages: string[];
  limitations: string[];
  whyAdvancedDiffers: string;
  realWorldExample: string;
  whatToObserveInSimulation: string[];
}

export interface BeginnerLearningResource {
  kind: 'youtube' | 'reading';
  actionLabel: 'Watch and Learn' | 'Read and Explore';
  title: string;
  provider: string;
  description: string;
  url: string;
}

export interface BeginnerApplicationGuide {
  applicationId: string;
  friendlyTagline: string;
  whatIsIt: string[];
  helpfulTerms: BeginnerGlossaryTerm[];
  whereUsedIntro: string;
  realWorldUses: BeginnerRealWorldUse[];
  howItWorksIntro: string;
  howItWorksSteps: string[];
  flowNodes: SignalFlowNode[];
  componentsIntro: string;
  components: BeginnerSystemComponent[];
  parameterGuidesIntro: string;
  parameterGuides: BeginnerParameterGuide[];
  sandboxIntro: string;
  recommendedMethod: RecommendedStartingMethod;
  explorePrompt: string;
  learnMoreResources: [BeginnerLearningResource, BeginnerLearningResource];
}
