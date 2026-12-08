import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attemptStripPlacement,
  createInitialWeavingState,
  flipStripPattern,
  getCrossingSign,
  getNextRecommendedRow,
  getWeavingHint,
} from './weavingRules';

test('initial state has 4 unplaced strips and selects weft-1', () => {
  const state = createInitialWeavingState();
  assert.equal(state.strips.length, 4);
  assert.equal(state.completedCount, 0);
  assert.equal(state.isComplete, false);
  assert.equal(state.selectedStripId, 'weft-1');
  assert.equal(getNextRecommendedRow(state), 0);
});

test('crossing signs strictly alternate between over-first and under-first', () => {
  assert.deepEqual(
    [0, 1, 2, 3].map((c) => getCrossingSign('over-first', c)),
    [1, -1, 1, -1],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((c) => getCrossingSign('under-first', c)),
    [-1, 1, -1, 1],
  );
});

test('detects incorrect pattern placement and returns Arabic corrective message', () => {
  const initial = createInitialWeavingState();
  // Row 1 requires 'under-first', but weft-2 starts as 'over-first'
  const { nextState, outcome } = attemptStripPlacement(initial, 'weft-2', 1);
  assert.equal(outcome, 'wrong-pattern');
  assert.equal(nextState.mistakes, 1);
  assert.equal(nextState.completedCount, 0);
  assert.equal(nextState.feedback.tone, 'error');
  assert.ok(nextState.feedback.correctiveTip && nextState.feedback.correctiveTip.includes('قلب'));
});

test('detects drop outside the loom safely without corrupting state', () => {
  const initial = createInitialWeavingState();
  const { nextState, outcome } = attemptStripPlacement(initial, 'weft-1', null);
  assert.equal(outcome, 'outside');
  assert.equal(nextState.completedCount, 0);
  assert.equal(nextState.feedback.tone, 'error');
});

test('flipping strip fixes pattern mismatch and completes full 4-row weave', () => {
  let state = createInitialWeavingState();

  // Row 0 needs over-first -> weft-1 is over-first
  let res = attemptStripPlacement(state, 'weft-1', 0);
  assert.equal(res.outcome, 'correct');
  state = res.nextState;
  assert.equal(state.completedCount, 1);

  // Attempting to place weft-2 into occupied row 0 returns 'occupied'
  const occ = attemptStripPlacement(state, 'weft-2', 0);
  assert.equal(occ.outcome, 'occupied');

  // Hint recommends flipping weft-2 for row 1
  const hinted = getWeavingHint(state);
  assert.ok(hinted.feedback.correctiveTip?.includes('قلب'));

  // Flip weft-2 to under-first and place on row 1
  state = flipStripPattern(state, 'weft-2');
  res = attemptStripPlacement(state, 'weft-2', 1);
  assert.equal(res.outcome, 'correct');
  state = res.nextState;

  // Flip weft-3 to over-first and place on row 2
  state = flipStripPattern(state, 'weft-3');
  res = attemptStripPlacement(state, 'weft-3', 2);
  assert.equal(res.outcome, 'correct');
  state = res.nextState;

  // weft-4 is already under-first -> place on row 3
  res = attemptStripPlacement(state, 'weft-4', 3);
  assert.equal(res.outcome, 'correct');
  state = res.nextState;

  assert.equal(state.completedCount, 4);
  assert.equal(state.isComplete, true);
  assert.equal(state.feedback.tone, 'complete');
});
