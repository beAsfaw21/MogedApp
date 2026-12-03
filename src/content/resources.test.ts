import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formulaReferenceItems,
  getFormulaById,
  getGlossaryTermById,
  glossaryTerms,
} from './resources';
import { formulaExplorerModels } from './formulaExplorers';
import {
  EXTERNAL_LIBRARY_CATEGORIES,
  externalLibraryResources,
} from './externalLibrary';
import { resolveLabConfigFromUrl } from './resourceNavigation';
import { getChapterById } from './registry/curriculumRegistry';
import { getTradeoffById } from './tradeoffs/tradeoffRegistry';
import {
  APPLICATION_EXPERIMENT_REGISTRY,
  isValidExperimentId,
} from './experiments/experimentRegistry';
import {
  createDefaultSimulationConfig,
  runSimulation,
} from '../simulation-engine/engine';

const VALID_GENERIC_CHAPTER_SECTIONS = new Set([
  'section-overview',
  'section-concepts',
  'section-equations',
  'section-derivations',
  'section-simulation',
  'planned-syllabus',
  'planned-objectives',
]);

test('Core Equation Sheet preserves original formulas and adds required coverage with full metadata', () => {
  const requiredFormulaIds = ['fr-1', 'fr-parseval', 'fr-2', 'fr-3', 'fr-4', 'fr-5', 'fr-6', 'fr-7'];
  for (const id of requiredFormulaIds) {
    const f = getFormulaById(id);
    assert.ok(f, `Missing core formula ${id}`);
    assert.ok(f.latex.length > 0, `${id} missing LaTeX`);
    assert.ok(f.plainText.length > 0, `${id} missing plainText`);
    assert.ok(f.physicalMeaning.length > 10, `${id} missing physicalMeaning`);
    assert.ok(f.variables.length >= 2, `${id} needs variable definitions`);
    assert.ok(f.assumptions.length >= 1, `${id} needs assumptions`);
    assert.ok(f.practicalApplication.length > 10, `${id} needs practicalApplication`);
    assert.ok(f.workedExample.steps.length >= 2, `${id} needs workedExample steps`);
    assert.ok(f.commonMistakes.length >= 1, `${id} needs commonMistakes`);
  }

  // Ensure all 6 categories have at least 1 formula
  const categories = new Set(formulaReferenceItems.map((f) => f.category));
  for (const cat of [
    'signals',
    'fourier',
    'hilbert',
    'amplitude-modulation',
    'angle-modulation',
    'noise',
  ] as const) {
    assert.ok(categories.has(cat), `Missing formula category ${cat}`);
  }
});

test('Engineering Terminology Glossary preserves original 10 terms and expands with all 29 required terms', () => {
  const requiredNames = [
    // Original 10
    'Analytic Signal',
    'Additive White Gaussian Noise',
    'Carson’s Rule',
    'Double-Sideband Suppressed Carrier',
    'Figure of Merit',
    'Gibbs Phenomenon',
    'Hilbert Transform',
    'I/Q Representation',
    'Over-Modulation',
    'Vestigial Sideband',
    // Expanded 29
    'Fourier Series',
    'Fourier Transform',
    'Parseval’s Theorem',
    'Bandwidth',
    'Baseband',
    'Passband',
    'Carrier Frequency',
    'Modulation Index',
    'Amplitude Modulation',
    'Frequency Modulation',
    'Phase Modulation',
    'Single-Sideband Modulation',
    'Quadrature Amplitude Modulation',
    'Phase-Shift Keying',
    'Frequency-Shift Keying',
    'Coherent Detection',
    'Envelope Detection',
    'Signal-to-Noise Ratio',
    'Noise Spectral Density',
    'Probability Density Function',
    'Spectral Efficiency',
    'Symbol Rate',
    'Bit Rate',
    'Nyquist Criterion',
    'Inter-Symbol Interference',
    'Radio Frequency',
    'Intermediate Frequency',
    'Local Oscillator',
    'Quadrature Modulation',
  ];

  assert.equal(glossaryTerms.length, 39);
  const actualTerms = new Set(glossaryTerms.map((g) => g.term));
  for (const expected of requiredNames) {
    assert.ok(actualTerms.has(expected), `Missing glossary term "${expected}"`);
  }
});

test('Every formula and glossary item resolves to an exact valid chapter, topic, and sectionId', () => {
  const allResources = [...formulaReferenceItems, ...glossaryTerms];

  for (const item of allResources) {
    const target = item.lessonTarget;
    const chapter = getChapterById(target.chapterId);
    assert.ok(chapter, `${item.id} points to unknown chapter ${target.chapterId}`);

    if (chapter.status === 'planned') {
      assert.ok(
        target.sectionId === 'planned-syllabus' || target.sectionId === 'planned-objectives',
        `${item.id} planned chapter sectionId "${target.sectionId}" invalid`
      );
      continue;
    }

    assert.ok(target.topicId, `${item.id} missing topicId for published chapter ${chapter.id}`);
    const topic = chapter.topics.find((t) => t.id === target.topicId);
    assert.ok(topic, `${item.id} topicId "${target.topicId}" not found in ${chapter.id}`);

    const validIds = new Set<string>([
      ...VALID_GENERIC_CHAPTER_SECTIONS,
      ...topic.concepts.map((c) => c.id),
      ...topic.equations.map((e) => e.id),
      ...topic.derivations.map((d) => `${topic.id}-step-${d.stepNumber}`),
    ]);

    assert.ok(
      validIds.has(target.sectionId),
      `${item.id} sectionId "${target.sectionId}" does not match any element in topic "${topic.id}"`
    );
  }
});

test('Every labTarget configures a valid experiment override or working General Signal Lab simulation preset', () => {
  const allResources = [...formulaReferenceItems, ...glossaryTerms];

  for (const item of allResources) {
    const lab = item.labTarget;
    if (lab.mode === 'experiment') {
      assert.ok(
        isValidExperimentId(lab.experimentId),
        `${item.id} has invalid experimentId "${lab.experimentId}"`
      );
      const def = APPLICATION_EXPERIMENT_REGISTRY[lab.experimentId];
      if (lab.experimentOverrides) {
        const defaultKeys = new Set(Object.keys(def.defaultParams));
        for (const overrideKey of Object.keys(lab.experimentOverrides)) {
          assert.ok(
            defaultKeys.has(overrideKey),
            `${item.id} override key "${overrideKey}" does not exist on ${lab.experimentId}.defaultParams`
          );
        }
      }
    } else {
      const cfg = createDefaultSimulationConfig();
      cfg.source.waveform = lab.labPreset.waveform;
      cfg.source.frequencyHz = lab.labPreset.frequencyHz;
      if (lab.labPreset.harmonicsCount !== undefined) {
        cfg.source.harmonicsCount = lab.labPreset.harmonicsCount;
      }
      cfg.txRx.modulation = lab.labPreset.modulation;
      cfg.txRx.demodulation = lab.labPreset.demodulation;
      if (lab.labPreset.amModulationIndex !== undefined) {
        cfg.txRx.amModulationIndex = lab.labPreset.amModulationIndex;
      }
      if (lab.labPreset.fmBeta !== undefined) {
        cfg.txRx.fmBeta = lab.labPreset.fmBeta;
      }
      if (lab.labPreset.pmDeviationRad !== undefined) {
        cfg.txRx.pmDeviationRad = lab.labPreset.pmDeviationRad;
      }
      if (lab.labPreset.carrierFrequencyHz !== undefined) {
        cfg.txRx.carrierFrequencyHz = lab.labPreset.carrierFrequencyHz;
      }
      if (lab.labPreset.localOscPhaseErrorDeg !== undefined) {
        cfg.txRx.localOscPhaseErrorDeg = lab.labPreset.localOscPhaseErrorDeg;
      }
      cfg.channel.awgnEnabled = lab.labPreset.awgnEnabled;
      cfg.channel.snrDb = lab.labPreset.snrDb;

      const simResult = runSimulation(cfg);
      assert.ok(
        Number.isFinite(simResult.measurements.outputSinadDb),
        `${item.id} labPreset produced invalid SINAD`
      );
      assert.ok(
        simResult.measurements.carsonBandwidthHz > 0,
        `${item.id} labPreset produced invalid bandwidth`
      );
      assert.ok(
        simResult.measurements.txPowerW > 0,
        `${item.id} labPreset produced invalid txPower`
      );
    }
  }

  // Specific requirement verification: Carson's Rule opens FM broadcast experiment in FM mode
  const carsonFormula = getFormulaById('fr-6');
  assert.ok(carsonFormula && carsonFormula.labTarget.mode === 'experiment');
  assert.equal(carsonFormula.labTarget.experimentId, 'radio-broadcasting');
  assert.equal(carsonFormula.labTarget.experimentOverrides?.mode, 'fm');

  // URL restoration verifies persistence across refresh/history navigation
  const restoredCarson = resolveLabConfigFromUrl({ resourceId: 'fr-6' });
  assert.equal(restoredCarson.experimentOverrides?.mode, 'fm');
  assert.equal(restoredCarson.experimentOverrides?.fmDeviationKhz, 75);

  const restoredLoErr = resolveLabConfigFromUrl({ resourceId: 'fr-5' });
  assert.ok(restoredLoErr.externalPreset);
  assert.equal(restoredLoErr.externalPreset.preset.localOscPhaseErrorDeg, 60);
});

test('All cross-references and External Library URLs resolve cleanly', () => {
  for (const item of [...formulaReferenceItems, ...glossaryTerms]) {
    for (const fid of item.related.formulaIds ?? []) {
      assert.ok(getFormulaById(fid), `${item.id} references missing formula ${fid}`);
    }
    for (const gid of item.related.glossaryIds ?? []) {
      assert.ok(getGlossaryTermById(gid), `${item.id} references missing glossary term ${gid}`);
    }
    if (item.related.tradeoffId) {
      assert.ok(
        getTradeoffById(item.related.tradeoffId),
        `${item.id} references missing tradeoff ${item.related.tradeoffId}`
      );
    }
  }

  for (const formula of formulaReferenceItems) {
    if (formula.explorerId) {
      assert.ok(
        formulaExplorerModels[formula.explorerId],
        `${formula.id} references missing explorerId ${formula.explorerId}`
      );
    }
    for (const extId of formula.externalRefIds ?? []) {
      assert.ok(
        externalLibraryResources.some((res) => res.id === extId),
        `${formula.id} references missing externalRefId ${extId}`
      );
    }
  }

  for (const term of glossaryTerms) {
    for (const rtId of term.relatedTermIds ?? []) {
      assert.ok(
        getGlossaryTermById(rtId),
        `${term.id} references missing relatedTermId ${rtId}`
      );
    }
  }

  const expectedCategories = new Set(EXTERNAL_LIBRARY_CATEGORIES.map((c) => c.id));
  assert.ok(externalLibraryResources.length >= 15);
  for (const res of externalLibraryResources) {
    assert.ok(res.url.startsWith('https://'), `${res.id} URL must use HTTPS`);
    assert.ok(expectedCategories.has(res.category), `${res.id} invalid library category`);
  }
});

test('Interactive Formula Explorer calculators produce accurate engineering results', () => {
  // 1. AM efficiency at μ = 1.0, Ac = 10 V -> η = 33.33%, Pc = 50.00 W
  const amRes = formulaExplorerModels['exp-am-efficiency'].compute({ mu: 1.0, ac: 10 });
  assert.equal(amRes.outputs[0].value, '33.33');
  assert.equal(amRes.outputs[1].value, '50.00');

  // 2. Carson FM bandwidth at Δf = 75 kHz, fm = 15 kHz -> BT = 180.0 kHz, β = 5.00
  const carsonRes = formulaExplorerModels['exp-carson-fm'].compute({ deltaF: 75, fm: 15 });
  assert.equal(carsonRes.outputs[0].value, '180.0');
  assert.equal(carsonRes.outputs[1].value, '5.00');

  // 3. AWGN thermal noise at 290 K, 200 kHz -> ~ -121.0 dBm
  const awgnRes = formulaExplorerModels['exp-awgn-noise'].compute({ tempK: 290, bwKhz: 200 });
  const dbm = Number(awgnRes.outputs[0].value);
  assert.ok(dbm > -121.5 && dbm < -120.5, `Expected ~ -121 dBm, got ${dbm}`);

  // 4. Coherent LO phase error at 60° -> cos(60°) = 0.5000
  const loRes = formulaExplorerModels['exp-lo-phase-error'].compute({ phiDeg: 60, ac: 2 });
  assert.equal(loRes.outputs[0].value, '0.5000');

  // 5. Rectangular pulse first null at τ = 2 μs -> 500.0 kHz
  const rectRes = formulaExplorerModels['exp-rect-pulse'].compute({ tauUs: 2, amp: 1 });
  assert.equal(rectRes.outputs[0].value, '500.0');

  // 6. WBFM Figure of Merit at β = 5 -> 37.50
  const fomRes = formulaExplorerModels['exp-wbfm-fom'].compute({ beta: 5, gammaDb: 22 });
  assert.equal(fomRes.outputs[0].value, '37.50');

  // 7. Parseval square wave A = 1, N = 3 -> 93.31%
  const parsevalRes = formulaExplorerModels['exp-parseval-power'].compute({
    amp: 1,
    oddTerms: 3,
  });
  assert.equal(parsevalRes.outputs[2].value, '93.31');
});
