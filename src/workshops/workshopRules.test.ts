import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWoodworkingTool,
  createInitialBishtState,
  createInitialWoodState,
  evaluatePotteryShape,
  executeBishtStitch,
  POTTERY_PRESETS,
} from './workshopRules';

test('Bisht embroidery rejects wrong thread before accepting correct Barisem stage', () => {
  let state = createInitialBishtState();
  state = { ...state, selectedThread: 'zari-gold' };
  state = executeBishtStitch(state);
  assert.equal(state.feedback.tone, 'error');
  assert.equal(state.completedStageIds.length, 0);

  state = { ...state, selectedThread: 'barisem-silk', selectedZone: 'inner-seam' };
  state = executeBishtStitch(state);
  assert.equal(state.feedback.tone, 'success');
  assert.deepEqual(state.completedStageIds, ['barisem-base']);
});

test('Bisht embroidery rejects wrong zone on Hayla stage and completes all 4 stages', () => {
  let state = createInitialBishtState();
  state = executeBishtStitch(state); // 1. barisem-base (silk + inner-seam)

  state = { ...state, selectedThread: 'zari-gold', selectedZone: 'inner-seam' }; // wrong zone for Hayla
  state = executeBishtStitch(state);
  assert.equal(state.feedback.tone, 'error');
  assert.equal(state.completedStageIds.length, 1);

  state = { ...state, selectedZone: 'outer-border' };
  state = executeBishtStitch(state); // 2. hayla

  state = { ...state, selectedZone: 'inner-seam' };
  state = executeBishtStitch(state); // 3. mukassar

  state = { ...state, selectedZone: 'crest-line' };
  state = executeBishtStitch(state); // 4. buruj

  assert.equal(state.isComplete, true);
  assert.equal(state.feedback.tone, 'complete');
  assert.equal(state.completedStageIds.length, 4);
});

test('Pottery wheel evaluation detects exact Jahlah target vs off-target lump', () => {
  const offTarget = evaluatePotteryShape(
    { height: 0.9, bellyRadius: 0.45, neckRadius: 0.6, rimFlare: 0.0 },
    'jahlah',
  );
  assert.equal(offTarget.isMatch, false);
  assert.ok(offTarget.accuracyPercent < 80);

  const exactTarget = evaluatePotteryShape(POTTERY_PRESETS.jahlah.target, 'jahlah');
  assert.equal(exactTarget.isMatch, true);
  assert.ok(exactTarget.accuracyPercent >= 90);
});

test('Woodworking sequence enforces correct tool order and completes all 5 steps', () => {
  let state = createInitialWoodState();
  state = { ...state, selectedToolId: 'chisel' };
  state = applyWoodworkingTool(state);
  assert.equal(state.feedback.tone, 'error');
  assert.equal(state.completedStepCount, 0);

  const order = ['plane', 'compass', 'chisel', 'mallet', 'brass-stud'] as const;
  for (const toolId of order) {
    state = { ...state, selectedToolId: toolId };
    state = applyWoodworkingTool(state);
  }
  assert.equal(state.isComplete, true);
  assert.equal(state.completedStepCount, 5);
  assert.equal(state.feedback.tone, 'complete');
});
