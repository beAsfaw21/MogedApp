import assert from 'node:assert/strict';
import test from 'node:test';
import { engineeringApplications } from './applications';
import {
  beginnerApplicationGuides,
  getBeginnerGuideByApplicationId,
} from './beginnerApplications';

test('every engineering application has a complete beginner guide', () => {
  assert.equal(beginnerApplicationGuides.length, engineeringApplications.length);

  const seenUrls = new Set<string>();

  for (const app of engineeringApplications) {
    const guide = getBeginnerGuideByApplicationId(app.id);
    assert.ok(guide, `Missing beginner guide for ${app.id}`);

    assert.ok(guide.whatIsIt.length >= 2, `${app.id} needs beginner intro paragraphs`);
    assert.ok(guide.helpfulTerms.length >= 2, `${app.id} needs helpful beginner terms`);
    assert.ok(guide.realWorldUses.length >= 3, `${app.id} needs real-world uses`);
    assert.ok(guide.howItWorksSteps.length >= 4, `${app.id} needs step-by-step process`);
    assert.ok(guide.flowNodes.length >= 5, `${app.id} needs visual flow diagram nodes`);
    assert.ok(guide.components.length >= 3, `${app.id} needs main components`);
    assert.ok(guide.parameterGuides.length >= 4, `${app.id} needs detailed parameter explanations`);
    assert.ok(guide.parameterGuidesIntro.length > 20);
    assert.ok(guide.sandboxIntro.length > 20);

    for (const pg of guide.parameterGuides) {
      assert.ok(pg.fullName.length > 3);
      assert.ok(pg.unit.length > 0);
      assert.ok(pg.simpleMeaning.length > 15);
      assert.ok(pg.whyItMatters.length > 15);
      assert.ok(pg.howObtained.length > 15);
      assert.ok(pg.effectIfIncreased.length > 10);
      assert.ok(pg.effectIfDecreased.length > 10);
      assert.ok(pg.simulationEffect.length > 10);
    }

    const rm = guide.recommendedMethod;
    assert.ok(rm.methodName.length > 0);
    assert.ok(rm.introductoryNote.length > 20);
    assert.ok(rm.problemItSolves.length > 20);
    assert.ok(rm.howItWorksSimple.length > 20);
    assert.ok(rm.whySuitableForBeginners.length > 20);
    assert.ok(rm.advantages.length >= 2);
    assert.ok(rm.limitations.length >= 2);
    assert.ok(rm.whyAdvancedDiffers.length > 20);
    assert.ok(rm.realWorldExample.length > 20);
    assert.ok(rm.whatToObserveInSimulation.length >= 2);

    assert.equal(guide.learnMoreResources.length, 2, `${app.id} must have exactly 2 resources`);
    const [watchRes, readRes] = guide.learnMoreResources;
    assert.equal(watchRes.kind, 'youtube');
    assert.match(watchRes.url, /^https:\/\/www\.youtube\.com\/watch\?v=/);
    assert.equal(readRes.kind, 'reading');
    assert.match(readRes.url, /^https:\/\//);

    assert.ok(!seenUrls.has(watchRes.url), `Duplicate resource URL ${watchRes.url}`);
    assert.ok(!seenUrls.has(readRes.url), `Duplicate resource URL ${readRes.url}`);
    seenUrls.add(watchRes.url);
    seenUrls.add(readRes.url);
  }
});

test('recommended starting methods and core parameter equations match analog curriculum requirements', () => {
  const satellite = getBeginnerGuideByApplicationId('app-satellite-comms');
  assert.ok(satellite);
  assert.match(satellite.recommendedMethod.methodName, /Analog FM/i);
  assert.match(satellite.recommendedMethod.introductoryNote, /Phase Modulation|FM/i);
  assert.ok(satellite.parameterGuides.some((p) => /Transmit Power/i.test(p.fullName) && /10\s*\\log_\{10\}/.test(p.formulaLatex ?? '')));
  assert.ok(satellite.parameterGuides.some((p) => /Ground Dish Gain/i.test(p.fullName) && /dBi/.test(p.unit)));
  assert.ok(satellite.parameterGuides.some((p) => /Slant Range/i.test(p.fullName)));
  assert.ok(satellite.parameterGuides.some((p) => /Free-Space Path Loss/i.test(p.fullName) && /92\.45/.test(p.formulaLatex ?? '')));

  const optical = getBeginnerGuideByApplicationId('app-optical-fiber');
  assert.ok(optical);
  assert.match(optical.recommendedMethod.methodName, /Analog Optical FM/i);
  assert.match(optical.recommendedMethod.introductoryNote, /Analog Optical AM/i);
  assert.ok(optical.parameterGuides.some((p) => /Wavelength/i.test(p.fullName)));
  assert.ok(optical.parameterGuides.some((p) => /Attenuation/i.test(p.fullName)));
  assert.ok(optical.parameterGuides.some((p) => /Optical Signal-to-Noise Ratio/i.test(p.fullName) && p.abbreviation === 'OSNR'));
  assert.ok(optical.parameterGuides.some((p) => /Modulation Bandwidth/i.test(p.fullName)));

  const radar = getBeginnerGuideByApplicationId('app-radar-systems');
  assert.ok(radar);
  assert.match(radar.recommendedMethod.methodName, /Basic Pulsed Radar/i);
  assert.ok(radar.flowNodes.some((n) => /echo/i.test(n.label)));
  assert.ok(radar.parameterGuides.some((p) => /Pulse Duration/i.test(p.fullName)));
  assert.ok(radar.parameterGuides.some((p) => /Pulse Repetition Frequency/i.test(p.fullName)));

  const cellular = getBeginnerGuideByApplicationId('app-wireless-mimo');
  assert.ok(cellular);
  assert.match(cellular.recommendedMethod.methodName, /Analog FM/i);
  assert.match(cellular.recommendedMethod.introductoryNote, /LTI/i);
  assert.ok(cellular.parameterGuides.some((p) => /Beamforming/i.test(p.fullName)));
  assert.ok(cellular.parameterGuides.some((p) => /Multipath/i.test(p.fullName)));

  const sdr = getBeginnerGuideByApplicationId('app-sdr-transceiver');
  assert.ok(sdr);
  assert.match(sdr.recommendedMethod.methodName, /Quadrature Baseband/i);
  assert.ok(sdr.parameterGuides.some((p) => /Image Rejection Ratio/i.test(p.fullName)));
  assert.ok(sdr.parameterGuides.some((p) => /Hilbert/i.test(p.fullName)));
});
