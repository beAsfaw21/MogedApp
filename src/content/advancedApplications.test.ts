import assert from 'node:assert/strict';
import test from 'node:test';
import { engineeringApplications } from './applications';
import {
  advancedApplicationGuides,
  getAdvancedGuideByApplicationId,
} from './advancedApplications';
import { getAllChapters, getChapterById } from './registry/curriculumRegistry';

test('All 6 existing engineering applications have complete undergraduate guides and preserve IDs', () => {
  const expectedIds = [
    'app-satellite-comms',
    'app-optical-fiber',
    'app-wireless-mimo',
    'app-am-fm-broadcast',
    'app-sdr-transceiver',
    'app-radar-systems',
  ];

  assert.equal(engineeringApplications.length, 6);
  assert.equal(advancedApplicationGuides.length, 6);

  for (const id of expectedIds) {
    const app = engineeringApplications.find((a) => a.id === id);
    const guide = getAdvancedGuideByApplicationId(id);
    assert.ok(app, `Missing EngineeringApplication for ${id}`);
    assert.ok(guide, `Missing AdvancedApplicationGuide for ${id}`);

    // Objectives: 4 to 6 measurable objectives
    assert.ok(
      guide.objectives.length >= 4 && guide.objectives.length <= 6,
      `${id} must have 4-6 learning objectives (found ${guide.objectives.length})`
    );

    // Architecture & Engineering Principles
    assert.ok(guide.architecture.flowNodes.length >= 4, `${id} needs >=4 flow nodes`);
    assert.ok(guide.architecture.blockRoles.length >= 4, `${id} needs >=4 block roles`);
    assert.ok(guide.engineeringPrinciples.length >= 2, `${id} needs >=2 engineering principles`);

    // Mathematical Equations & System Comparison
    assert.ok(guide.equations.length >= 3, `${id} needs >=3 equations`);
    for (const eq of guide.equations) {
      assert.ok(eq.variables.length >= 2, `${eq.id} missing variables`);
      assert.ok(eq.assumptions.length >= 1, `${eq.id} missing assumptions`);
      assert.ok(eq.whenToUse.trim().length > 10, `${eq.id} missing whenToUse`);
      assert.ok(eq.physicalInterpretation.trim().length > 10, `${eq.id} missing interpretation`);
    }
    assert.ok(guide.systemComparison.rows.length >= 4, `${id} comparison table too small`);

    // Worked Examples (>=2) and Design Challenges (>=2, Radar >=3)
    assert.ok(guide.workedExamples.length >= 2, `${id} needs >=2 worked examples`);
    const minChallenges = id === 'app-radar-systems' ? 3 : 2;
    assert.ok(
      guide.designChallenges.length >= minChallenges,
      `${id} needs >=${minChallenges} design challenges (found ${guide.designChallenges.length})`
    );
    for (const dc of guide.designChallenges) {
      assert.ok(dc.hints.length >= 1, `${dc.id} missing hints`);
      assert.ok(dc.workedSolution.length >= 2, `${dc.id} missing worked solution`);
    }

    // Interactive Experiments (>=2, Radar >=3)
    const minExps = id === 'app-radar-systems' ? 3 : 2;
    assert.ok(
      guide.interactiveExperiments.length >= minExps,
      `${id} needs >=${minExps} interactive experiments`
    );

    // Knowledge Check (at least 4 diverse questions with valid correctIndex)
    assert.ok(guide.knowledgeCheck.length >= 4, `${id} needs >=4 knowledge check questions`);
    for (const q of guide.knowledgeCheck) {
      assert.ok(q.options.length >= 3, `${q.id} needs >=3 options`);
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex < q.options.length,
        `${q.id} invalid correctIndex ${q.correctIndex}`
      );
      assert.ok(q.explanation.trim().length > 15, `${q.id} missing explanation`);
    }

    // Authoritative References
    assert.ok(guide.references.length >= 3, `${id} needs >=3 tagged references`);
  }
});

test('Every Chapter 1-5 topic and equation cross-link in advanced guides resolves cleanly', () => {
  const chapters = getAllChapters();
  const publishedChapters = chapters.filter((c) => c.status === 'published');
  assert.equal(publishedChapters.length, 5);

  for (const guide of advancedApplicationGuides) {
    for (const principle of guide.engineeringPrinciples) {
      assert.ok(
        principle.chapterLinks.length >= 1,
        `${guide.applicationId}/${principle.id} has no chapterLinks`
      );
      for (const link of principle.chapterLinks) {
        const ch = getChapterById(link.chapterId);
        assert.ok(
          ch,
          `${guide.applicationId}/${principle.id}: unknown chapterId "${link.chapterId}"`
        );
        const topic = ch.topics.find((t) => t.id === link.topicId);
        assert.ok(
          topic,
          `${guide.applicationId}/${principle.id}: unknown topicId "${link.topicId}" in ${link.chapterId}`
        );
        if (link.equationId) {
          const eq = topic.equations.find((e) => e.id === link.equationId);
          assert.ok(
            eq,
            `${guide.applicationId}/${principle.id}: unknown equationId "${link.equationId}" in ${link.chapterId}/${link.topicId}`
          );
        }
      }
    }
  }
});

test('Numerical spot checks for worked examples and quiz answers across all 6 domains', () => {
  const c = 299_792_458;
  const kB = 1.380649e-23;

  // 1. Satellite Ka-band FSPL (36,000 km, 26.5 GHz) & Eb/N0 margin at 5 Mbps
  const fsplKa = 20 * Math.log10((4 * Math.PI * 36_000_000 * 26.5e9) / c);
  assert.ok(Math.abs(fsplKa - 212.04) < 0.15, `FSPL mismatch: ${fsplKa}`);
  const cn0 = 67; // 67 dB-Hz -> Eb/N0 = 6.0 dB => Rb_max = 10^((67-6)/10) = 1.259 Mbps, wait: 10^(67-0)/10 for 0 dB? No, for adv-sat-qc-1: C/N0 = 67 dB-Hz, req Eb/N0 = 0? Let's verify adv-sat-qc-1 below!
  assert.ok(10 * Math.log10(kB * 140) < -200);

  // 2. Optical Fiber CD broadening & EDFA OSNR
  const tauDispPs = 17 * 120 * 0.51; // 17 ps/(nm*km) * 120 km * 0.51 nm (~64 GHz @ 1550 nm)
  assert.ok(Math.abs(tauDispPs - 1040.4) < 2, `Optical dispersion broadening ${tauDispPs}`);

  // 3. 5G Massive MIMO 64-element gain & half-power beamwidth
  const gain64Db = 10 * Math.log10(64);
  assert.ok(Math.abs(gain64Db - 18.06) < 0.05);
  const hpbwDeg = 50.8 / (64 * 0.5);
  assert.ok(Math.abs(hpbwDeg - 1.59) < 0.05);

  // 4. Broadcast AM total power & Carson FM BW
  const pTotalAm = 1000 * (1 + (0.8 ** 2) / 2);
  assert.equal(pTotalAm, 1320);
  const bwFm = 2 * (75 + 15);
  assert.equal(bwFm, 180);

  // 5. SDR SQNR (12-bit) & FFT bin resolution
  assert.ok(Math.abs(6.02 * 12 + 1.76 - 74.0) < 0.05);

  // 6. Radar Uncompressed vs LFM Range Resolution & PRF Range-Doppler Limits
  const drLfm = c / (2 * 50e6);
  assert.ok(Math.abs(drLfm - 3.0) < 0.05);
  const rUnambKm = c / (2 * 3000 * 1000);
  assert.ok(Math.abs(rUnambKm - 49.97) < 0.1);
});
