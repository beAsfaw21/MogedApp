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

test('recommended starting methods match curriculum requirements', () => {
  const satellite = getBeginnerGuideByApplicationId('app-satellite-comms');
  assert.ok(satellite);
  assert.match(satellite.recommendedMethod.methodName, /Analog FM/i);
  assert.match(satellite.recommendedMethod.introductoryNote, /QPSK/i);

  const optical = getBeginnerGuideByApplicationId('app-optical-fiber');
  assert.ok(optical);
  assert.match(optical.recommendedMethod.methodName, /On-Off Keying \(OOK\)/i);
  assert.match(optical.recommendedMethod.introductoryNote, /QPSK/i);

  const radar = getBeginnerGuideByApplicationId('app-radar-systems');
  assert.ok(radar);
  assert.match(radar.recommendedMethod.methodName, /Basic Pulsed Radar/i);
  assert.ok(radar.flowNodes.some((n) => /echo/i.test(n.label)));

  const cellular = getBeginnerGuideByApplicationId('app-wireless-mimo');
  assert.ok(cellular);
  assert.match(cellular.recommendedMethod.methodName, /Analog FM/i);
  assert.match(cellular.recommendedMethod.introductoryNote, /4G.*5G.*OFDM.*QAM/i);
});
