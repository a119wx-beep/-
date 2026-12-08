import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialGuidedState,
  enterDemoPhase,
  enterFeedbackPhase,
  enterHighlightPhase,
  enterRepeatPhase,
  GUIDED_PHASES,
} from './guidedLoop';

test('guided loop contains all 5 structured educational phases in order', () => {
  assert.equal(GUIDED_PHASES.length, 5);
  assert.deepEqual(
    GUIDED_PHASES.map((p) => p.id),
    ['explain', 'highlight', 'demo', 'repeat', 'feedback'],
  );
});

test('guided transitions advance cleanly from explain -> highlight -> demo -> repeat -> feedback', () => {
  const s1 = createInitialGuidedState('plane', 'ابدأ بتسوية اللوح');
  assert.equal(s1.phase, 'explain');
  assert.equal(s1.highlightedTargetId, 'plane');

  const s2 = enterHighlightPhase('plane', 'المسحاج');
  assert.equal(s2.phase, 'highlight');
  assert.equal(s2.demoPlaying, false);

  const s3 = enterDemoPhase('plane', 'تسوية اللوح');
  assert.equal(s3.phase, 'demo');
  assert.equal(s3.demoPlaying, true);

  const s4 = enterRepeatPhase('plane', 'اختر المسحاج ثم اضغط تطبيق الأداة');
  assert.equal(s4.phase, 'repeat');
  assert.equal(s4.demoPlaying, false);

  const s5 = enterFeedbackPhase(true, 'أحسنت! تم تنفيذ التسوية بنجاح.', 'compass');
  assert.equal(s5.phase, 'feedback');
  assert.equal(s5.highlightedTargetId, 'compass');
});
