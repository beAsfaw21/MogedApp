export interface BeginnerGlossaryTerm {
  term: string;
  plainDefinition: string;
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
  recommendedMethod: RecommendedStartingMethod;
  explorePrompt: string;
  learnMoreResources: [BeginnerLearningResource, BeginnerLearningResource];
}
