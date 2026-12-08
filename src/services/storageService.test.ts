import test from 'node:test';
import assert from 'node:assert/strict';
import { CRAFTS_CATALOG, CRAFT_CATEGORIES, filterCrafts, getCraftsByCategoryGrouped } from '../data/crafts';
import {
  calculateCraftProgress,
  calculateOverallProgress,
  createDefaultProgressState,
  markWeaving3DCompleted,
  markWorkshop3DCompleted,
  recordLiveWorkshopSessionSave,
  sanitizeProgressState,
  toggleCraftStepCompletion,
} from './storageService';

test('craft catalog includes 32 Al-Ahsa crafts organized across 5 hierarchical categories', () => {
  assert.equal(CRAFT_CATEGORIES.length, 5);
  assert.equal(CRAFTS_CATALOG.length, 32);
  const grouped = getCraftsByCategoryGrouped(CRAFTS_CATALOG);
  assert.equal(grouped.length, 5);
  for (const g of grouped) {
    assert.ok(g.primaryItems.length >= 1, `Category ${g.id} must have at least 1 primary craft`);
  }
});

test('craft search filters accurately by Arabic name, region, and category', () => {
  const potteryResults = filterCrafts(CRAFTS_CATALOG, 'الفخار', 'all');
  assert.ok(potteryResults.length >= 2);
  assert.equal(potteryResults[0].id, 'pottery-alahsa');

  const palmResults = filterCrafts(CRAFTS_CATALOG, '', 'palm-crafts');
  assert.equal(palmResults.length, 8);

  const metalResults = filterCrafts(CRAFTS_CATALOG, '', 'metal-crafts');
  assert.equal(metalResults.length, 6);

  const emptyResults = filterCrafts(CRAFTS_CATALOG, 'لايوجدحرفةبهذاالاسم', 'all');
  assert.equal(emptyResults.length, 0);
});

test('toggling learning steps updates craft and overall progress accurately', () => {
  const bisht = CRAFTS_CATALOG[0];
  let state = createDefaultProgressState();

  state = toggleCraftStepCompletion(state, bisht.id, bisht.steps[0].id);
  state = toggleCraftStepCompletion(state, bisht.id, bisht.steps[1].id);

  const bishtProgress = calculateCraftProgress(bisht, state);
  assert.equal(bishtProgress.completedCount, 2);
  assert.equal(bishtProgress.percentage, 50);

  state = toggleCraftStepCompletion(state, bisht.id, bisht.steps[1].id);
  assert.equal(calculateCraftProgress(bisht, state).completedCount, 1);

  const overall = calculateOverallProgress(CRAFTS_CATALOG, state);
  assert.equal(overall.completedSteps, 1);
  assert.ok(overall.totalSteps >= 20);
});

test('completing 3D workshops and live sessions records progress safely', () => {
  let state = createDefaultProgressState();
  state = markWeaving3DCompleted(state, 5);
  assert.equal(state.weaving3DCompleted, true);
  assert.equal(state.weaving3DBestAttempts, 5);
  assert.ok(state.completedWorkshops3D.includes('palm-weaving'));
  assert.ok(state.crafts['saf-al-khous']?.completedStepIds.includes('khous-step-4'));

  state = markWorkshop3DCompleted(state, 'pottery-wheel');
  assert.ok(state.completedWorkshops3D.includes('pottery-wheel'));

  state = recordLiveWorkshopSessionSave(state, 'bisht-hasawi');
  assert.equal(state.liveSessionsCompleted, 1);
});

test('sanitizeProgressState safely recovers from corrupted storage payloads', () => {
  const safe = sanitizeProgressState({
    crafts: 'corrupted',
    weaving3DBestAttempts: -5,
    completedWorkshops3D: ['unknown', 'woodworking'],
  });
  assert.deepEqual(safe.crafts, {});
  assert.equal(safe.weaving3DBestAttempts, null);
  assert.deepEqual(safe.completedWorkshops3D, ['woodworking']);
});
