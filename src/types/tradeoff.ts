import type { DemodulationScheme, ModulationScheme, WaveformType } from './simulation';

export type ComparisonControlKey =
  | 'waveform'
  | 'messageFreqHz'
  | 'harmonicsCount'
  | 'amModulationIndex'
  | 'fmBeta'
  | 'pmDeviationRad'
  | 'loPhaseErrorDeg'
  | 'awgnEnabled'
  | 'snrDb';

export interface CompetingMethodSpec {
  id: string;
  name: string;
  shortLabel: string;
  color: string;
  summary: string;
  equationLatex?: string;
  advantages: string[];
  disadvantages: string[];
  limitations: string[];
  bestUseCondition: string;
  gains: string[];
  sacrifices: string[];
  simulationPreset?: {
    modulation: ModulationScheme;
    demodulation: DemodulationScheme;
    amModulationIndex?: number;
    fmBeta?: number;
    pmDeviationRad?: number;
    localOscPhaseErrorDeg?: number;
    useFixedNbfmBeta?: number;
  };
}

export interface ComparisonParameterRow {
  parameter: string;
  unitOrBasis: string;
  isQualitative?: boolean;
  values: Record<string, string>;
  engineeringInsight: string;
}

export interface DecisionScenarioOption {
  methodId: string;
  label: string;
  quickSummary: string;
}

export interface EngineeringDecisionScenario {
  id: string;
  title: string;
  scenarioPrompt: string;
  constraints: string[];
  options: DecisionScenarioOption[];
  recommendedMethodId: string;
  optionFeedback: Record<string, string>;
  detailedAnalysis: string;
  whenAnotherWins: string;
}

export interface InteractiveComparisonConfig {
  enabled: boolean;
  nonInteractiveReason?: string;
  comparisonType:
    | 'am-vs-dsbsc'
    | 'dsbsc-vs-ssb'
    | 'envelope-vs-coherent'
    | 'fm-vs-pm'
    | 'nbfm-vs-wbfm'
    | 'awgn-schemes'
    | 'fourier-convergence'
    | 'analytical-only';
  description: string;
  controls: ComparisonControlKey[];
  defaultConditions: {
    waveform?: WaveformType;
    messageFreqHz?: number;
    harmonicsCount?: number;
    amModulationIndex?: number;
    fmBeta?: number;
    pmDeviationRad?: number;
    loPhaseErrorDeg?: number;
    awgnEnabled?: boolean;
    snrDb?: number;
  };
  showSnrSweep?: boolean;
}

export interface EngineeringComparisonModule {
  id: string;
  chapterId: string;
  topicIds: string[];
  title: string;
  subtitle: string;
  introduction: {
    overview: string;
    problemSolved: string;
    whyEngineersChoose: string;
  };
  methods: CompetingMethodSpec[];
  comparisonParameters: ComparisonParameterRow[];
  assumptions: string[];
  interactiveComparison: InteractiveComparisonConfig;
  decisionScenarios: EngineeringDecisionScenario[];
  references: Array<{
    title: string;
    authorOrSource: string;
  }>;
}
