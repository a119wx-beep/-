import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTranscriptDelta,
  createInitialTranscriptState,
  finalizeTeacherTurn,
} from './transcriptMerge';

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

test('trailing user input_transcript tokens merge into single bubble even if teacher output starts slightly earlier', () => {
  let state = createInitialTranscriptState('أهلاً بك', '10:00');
  state = applyTranscriptDelta(state, 'user', 'السلام عليكم', 1000, '10:01', nextId);
  state = applyTranscriptDelta(state, 'teacher', 'وعليكم', 1200, '10:01', nextId);
  // Trailing user transcript token arrives 250ms after previous user token
  state = applyTranscriptDelta(state, 'user', ' وش طريقة الخوص', 1250, '10:01', nextId);

  const userMsgs = state.items.filter((i) => i.role === 'user');
  assert.equal(userMsgs.length, 1);
  assert.equal(userMsgs[0].text, 'السلام عليكم وش طريقة الخوص');
});

test('turn_complete only finalizes teacher bubble and preserves active user bubble for trailing words', () => {
  let state = createInitialTranscriptState('مرحباً', '10:00');
  state = applyTranscriptDelta(state, 'user', 'كيف أسف', 2000, '10:01', nextId);
  state = finalizeTeacherTurn(state, false);
  state = applyTranscriptDelta(state, 'user', ' الخوص؟', 2200, '10:01', nextId);

  const userMsgs = state.items.filter((i) => i.role === 'user');
  assert.equal(userMsgs.length, 1);
  assert.equal(userMsgs[0].text, 'كيف أسف الخوص؟');
});

test('interrupted teacher turn starts a new user bubble for the interrupting question', () => {
  let state = createInitialTranscriptState('مرحباً', '10:00');
  state = applyTranscriptDelta(state, 'user', 'اشرح لي الديمو', 1000, '10:01', nextId);
  state = applyTranscriptDelta(state, 'teacher', 'هذه خطوة التأسيس...', 1200, '10:01', nextId);
  state = finalizeTeacherTurn(state, true);
  state = applyTranscriptDelta(state, 'user', 'وش تقصد بالتأسيس؟', 1450, '10:01', nextId);

  const userMsgs = state.items.filter((i) => i.role === 'user');
  assert.equal(userMsgs.length, 2);
  assert.equal(userMsgs[0].text, 'اشرح لي الديمو');
  assert.equal(userMsgs[1].text, 'وش تقصد بالتأسيس؟');
});

test('subsequent user question after delay starts a fresh bubble cleanly', () => {
  let state = createInitialTranscriptState('مرحباً', '10:00');
  state = applyTranscriptDelta(state, 'user', 'السؤال الأول', 1000, '10:01', nextId);
  state = applyTranscriptDelta(state, 'teacher', 'الجواب الأول', 1400, '10:01', nextId);
  state = finalizeTeacherTurn(state, false);
  state = applyTranscriptDelta(state, 'user', 'السؤال الثاني', 3000, '10:01', nextId);

  const userMsgs = state.items.filter((i) => i.role === 'user');
  assert.equal(userMsgs.length, 2);
  assert.equal(userMsgs[1].text, 'السؤال الثاني');
});
