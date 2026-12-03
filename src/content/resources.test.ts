import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTERNAL_RESOURCE_CATEGORIES,
  FORMULA_CATEGORY_OPTIONS,
  externalEngineeringResources,
  formulaReferenceItems,
  getExternalResourceById,
  getFormulaById,
  getGlossaryTermById,
  glossaryTerms,
} from './resources';
import { getChapterById } from './registry/curriculumRegistry';
import { getTradeoffById } from './tradeoffs/tradeoffRegistry';
import { isValidExperimentId } from './experiments/experimentRegistry';
import {
  FORMULA_CALCULATORS,
  computeAmMetrics,
  computeAwgnWbfmMetrics,
  computeCarsonMetrics,
  normalizedSinc,
} from '../features/resources/formulaCalculators';
import { createDefaultSimulationConfig, runSimulation } from '../simulation-engine/engine';
import { buildUrlForNavigation } from '../utils/navigation';

test('preserves all 7 core formula categories and original 7 formulas', () => {
  const categoryIds = FORMULA_CATEGORY_OPTIONS.map((c) => c.id);
  assert.deepEqual(categoryIds, [
    'all',
    'signals',
    'fourier',
    'hilbert',
    'amplitude-modulation',
    'angle-modulation',
    'noise',
  ]);

  for (const id of ['fr-1', 'fr-2', 'fr-3', 'fr-4', 'fr-5', 'fr-6', 'fr-7']) {
    const f = getFormulaById(id);
    assert.ok(f, `Expected preserved formula ${id}`);
    assert.ok(f.variables.length >= 2, `${id} missing variable units`);
    assert.ok(f.assumptions.length >= 1, `${id} missing assumptions`);
    assert.ok(f.workedExample.steps.length >= 1, `${id} missing worked example`);
    assert.ok(f.commonMistakes.length >= 1, `${id} missing common mistakes`);
  }
});

test('preserves all 9 original glossary terms and includes all 30 requested expansion terms', () => {
  const requiredIds = [
    'gl-analytic',
    'gl-awgn',
    'gl-carson',
    'gl-dsbsc',
    'gl-fom',
    'gl-gibbs',
    'gl-hilbert',
    'gl-iq',
    'gl-overmod',
    'gl-fourier-series',
    'gl-fourier-transform',
    'gl-parseval',
    'gl-bandwidth',
    'gl-baseband',
    'gl-passband',
    'gl-carrier-freq',
    'gl-mod-index',
    'gl-am',
    'gl-fm',
    'gl-pm',
    'gl-ssb',
    'gl-vsb',
    'gl-qam',
    'gl-psk',
    'gl-fsk',
    'gl-coherent-det',
    'gl-envelope-det',
    'gl-snr',
    'gl-noise-psd',
    'gl-pdf',
    'gl-spectral-eff',
    'gl-symbol-rate',
    'gl-bit-rate',
    'gl-nyquist',
    'gl-isi',
    'gl-rf',
    'gl-if',
    'gl-lo',
    'gl-quad-mod',
  ];

  assert.equal(glossaryTerms.length, requiredIds.length);
  for (const id of requiredIds) {
    assert.ok(getGlossaryTermById(id), `Missing required glossary term ${id}`);
  }
});

test('all formulas and glossary entries resolve to real chapters, topics, sections, and working labs', () => {
  const checkEntry = (entry: {
    id: string;
    chapterId: string;
    topicId?: string;
    sectionId: string;
    labLaunch: (typeof formulaReferenceItems)[number]['labLaunch'];
  }) => {
    const ch = getChapterById(entry.chapterId);
    assert.ok(ch, `${entry.id} references unknown chapter ${entry.chapterId}`);

    if (ch.status === 'published') {
      const topic = ch.topics.find((t) => t.id === entry.topicId);
      assert.ok(topic, `${entry.id} references unknown topic ${entry.topicId} in ${ch.id}`);
      const validIds = new Set<string>([
        'section-intro',
        'section-theory',
        'section-equations',
        'section-exercises',
        ...topic.concepts.map((c) => c.id),
        ...topic.equations.map((eq) => eq.id),
        ...topic.exercises.map((ex) => ex.id),
      ]);
      assert.ok(
        validIds.has(entry.sectionId),
        `${entry.id} references unknown section ${entry.sectionId} in ${topic.id}`
      );
    } else {
      assert.match(
        entry.sectionId,
        /^planned-topic-\d+$/,
        `${entry.id} in planned chapter must target planned-topic-N`
      );
    }

    if (entry.labLaunch.mode === 'experiment') {
      assert.ok(
        isValidExperimentId(entry.labLaunch.experimentId),
        `${entry.id} invalid experimentId ${entry.labLaunch.experimentId}`
      );
    } else {
      const cfg = createDefaultSimulationConfig();
      if (entry.labLaunch.configPatch?.source) {
        cfg.source = { ...cfg.source, ...entry.labLaunch.configPatch.source };
      }
      if (entry.labLaunch.configPatch?.txRx) {
        cfg.txRx = { ...cfg.txRx, ...entry.labLaunch.configPatch.txRx };
      }
      if (entry.labLaunch.configPatch?.channel) {
        cfg.channel = { ...cfg.channel, ...entry.labLaunch.configPatch.channel };
      }
      const res = runSimulation(cfg);
      assert.ok(Number.isFinite(res.measurements.txPowerW), `${entry.id} signal-lab failed`);
    }
  };

  for (const f of formulaReferenceItems) {
    checkEntry(f);
    for (const rf of f.relatedFormulaIds) {
      assert.ok(getFormulaById(rf), `${f.id} unknown relatedFormula ${rf}`);
    }
    for (const rg of f.relatedGlossaryIds) {
      assert.ok(getGlossaryTermById(rg), `${f.id} unknown relatedGlossary ${rg}`);
    }
    for (const rt of f.relatedTradeoffIds) {
      assert.ok(getTradeoffById(rt), `${f.id} unknown relatedTradeoff ${rt}`);
    }
    for (const re of f.relatedExternalIds) {
      assert.ok(getExternalResourceById(re), `${f.id} unknown relatedExternal ${re}`);
    }
  }

  for (const g of glossaryTerms) {
    checkEntry(g);
    for (const rt of g.relatedTermIds) {
      assert.ok(getGlossaryTermById(rt), `${g.id} unknown relatedTerm ${rt}`);
    }
    for (const rf of g.relatedFormulaIds) {
      assert.ok(getFormulaById(rf), `${g.id} unknown relatedFormula ${rf}`);
    }
    for (const tr of g.relatedTradeoffIds) {
      assert.ok(getTradeoffById(tr), `${g.id} unknown relatedTradeoff ${tr}`);
    }
  }
});

test('external engineering library covers all 6 categories with valid HTTPS links', () => {
  const expectedCats = EXTERNAL_RESOURCE_CATEGORIES.filter(
    (c): c is { id: Exclude<typeof c.id, 'all'>; label: string } => c.id !== 'all'
  ).map((c) => c.id);
  const actualCats = new Set(externalEngineeringResources.map((r) => r.category));
  for (const cat of expectedCats) {
    assert.ok(actualCats.has(cat), `External reference library missing category ${cat}`);
  }
  for (const ref of externalEngineeringResources) {
    assert.ok(ref.url.startsWith('https://'), `${ref.id} must use verified https URL`);
    assert.ok(ref.title.length > 5 && ref.description.length > 15);
  }
});

test('interactive formula calculators evaluate calibrated communications equations accurately', () => {
  // Sinc
  assert.equal(normalizedSinc(0), 1);
  assert.ok(Math.abs(normalizedSinc(1)) < 1e-12);

  // Conventional AM (sinusoidal m(t), mu = 1 -> eta = 33.333%)
  const amFull = computeAmMetrics(1.0, 100);
  assert.ok(Math.abs(amFull.efficiencyPct - 100 / 3) < 1e-6);
  assert.equal(amFull.sidebandPowerW, 50);
  assert.equal(amFull.isOverModulated, false);
  assert.equal(computeAmMetrics(1.2, 100).isOverModulated, true);

  // Carson's FM Rule (Broadcast: delta_f = 75 kHz, fm = 15 kHz -> beta = 5, BT = 180 kHz)
  const carson = computeCarsonMetrics(75, 15);
  assert.equal(carson.beta, 5);
  assert.equal(carson.bandwidthKhz, 180);

  // AWGN & WBFM FoM (beta = 3.5 -> FoM = 18.375)
  const awgn = computeAwgnWbfmMetrics(55, 180, 3.5, -102, 15);
  assert.ok(Math.abs(awgn.fom - 18.375) < 1e-9);
  assert.ok(Math.abs(awgn.noisePowerDbm - (-128.64)) < 0.1);

  // LO Phase Error at 60 deg -> cos(60 deg) = 0.5
  const loRes = FORMULA_CALCULATORS['lo-phase-error'].evaluate({ phiDeg: 60, ac: 1 });
  assert.equal(loRes.metrics[0].value, '0.5000');
});

test('buildUrlForNavigation encodes deep-linked lessons, lab resources, and knowledge hub state', () => {
  assert.equal(
    buildUrlForNavigation('chapter-detail', {
      chapterId: 'dc-ch3',
      topicId: 'ch3-topic-2',
      sectionId: 'eq-carson',
    }),
    '/chapter-detail?chapter=dc-ch3&topic=ch3-topic-2&section=eq-carson'
  );

  assert.equal(
    buildUrlForNavigation('laboratory', {
      experimentId: 'radio-broadcasting',
      resourceId: 'fr-6',
    }),
    '/laboratory?experiment=radio-broadcasting&resource=fr-6'
  );

  assert.equal(
    buildUrlForNavigation('laboratory', {
      experimentId: null,
      presetId: 'dsb-phase-err',
      resourceId: 'fr-5',
    }),
    '/laboratory?preset=dsb-phase-err&resource=fr-5'
  );

  assert.equal(
    buildUrlForNavigation('resources', {
      resourceTab: 'explorer',
      formulaId: 'fr-4',
    }),
    '/resources?tab=explorer&formula=fr-4'
  );
});
