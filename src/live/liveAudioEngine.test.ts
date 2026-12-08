import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTimeDomainRms,
  downsampleFloat32To16k,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
  PcmPreRollBuffer,
} from './liveAudioEngine';

test('downsampleFloat32To16k downsamples 48kHz to 16kHz cleanly without clipping', () => {
  const input = new Float32Array(480);
  for (let i = 0; i < input.length; i += 1) {
    input[i] = Math.sin((2 * Math.PI * 440 * i) / 48000) * 0.5;
  }
  const out = downsampleFloat32To16k(input, 48000);
  assert.equal(out.length, 160);
  for (let i = 0; i < out.length; i += 1) {
    assert.ok(Math.abs(out[i]) <= 0.55, `sample ${i} exceeded amplitude bound: ${out[i]}`);
  }
});

test('float32ToPcm16Base64 and pcm16Base64ToFloat32 round-trip 16kHz audio accurately', () => {
  const input = new Float32Array([0, 0.5, -0.5, 0.25, -0.25, 0.8]);
  const b64 = float32ToPcm16Base64(input, 16000);
  const decoded = pcm16Base64ToFloat32(b64);
  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i += 1) {
    assert.ok(Math.abs(decoded[i] - input[i]) < 0.001, `mismatch at ${i}: ${decoded[i]} vs ${input[i]}`);
  }
});

test('computeTimeDomainRms returns 0 for silence (128) and positive energy for voice signal', () => {
  const silence = new Uint8Array(64).fill(128);
  assert.equal(computeTimeDomainRms(silence), 0);

  const voice = new Uint8Array(64);
  for (let i = 0; i < voice.length; i += 1) {
    voice[i] = i % 2 === 0 ? 156 : 100;
  }
  const level = computeTimeDomainRms(voice);
  assert.ok(level > 0.5 && level <= 1, `expected speech level in (0.5, 1], got ${level}`);
});

test('PcmPreRollBuffer keeps only latest N frames and clears on drain', () => {
  const ring = new PcmPreRollBuffer(3);
  ring.push('f1');
  ring.push('f2');
  ring.push('f3');
  ring.push('f4');
  assert.equal(ring.size, 3);
  assert.deepEqual(ring.drain(), ['f2', 'f3', 'f4']);
  assert.equal(ring.size, 0);
  assert.deepEqual(ring.drain(), []);
});
