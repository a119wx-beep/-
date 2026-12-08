import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveMicStatus } from './micState';

test('deriveMicStatus never reports listening when mic is inactive or permission idle', () => {
  const res = deriveMicStatus({
    micPermission: 'idle',
    micActive: false,
    micMuted: false,
    teacherState: 'idle',
    voiceServiceConfigured: true,
    sessionStatus: 'active',
    micErrorMessage: null,
  });
  assert.equal(res.status, 'ready');
  assert.equal(res.isActuallyListening, false);
});

test('deriveMicStatus reports listening only when permission granted, stream active, and session active', () => {
  const res = deriveMicStatus({
    micPermission: 'granted',
    micActive: true,
    micMuted: false,
    teacherState: 'listening',
    voiceServiceConfigured: true,
    sessionStatus: 'active',
    micErrorMessage: null,
  });
  assert.equal(res.status, 'listening');
  assert.equal(res.isActuallyListening, true);
});

test('deriveMicStatus reports muted when user mutes active mic', () => {
  const res = deriveMicStatus({
    micPermission: 'granted',
    micActive: true,
    micMuted: true,
    teacherState: 'idle',
    voiceServiceConfigured: true,
    sessionStatus: 'active',
    micErrorMessage: null,
  });
  assert.equal(res.status, 'muted');
  assert.equal(res.isActuallyListening, false);
});

test('deriveMicStatus reports speaking when teacher is talking', () => {
  const res = deriveMicStatus({
    micPermission: 'granted',
    micActive: true,
    micMuted: false,
    teacherState: 'speaking',
    voiceServiceConfigured: true,
    sessionStatus: 'active',
    micErrorMessage: null,
  });
  assert.equal(res.status, 'speaking');
  assert.equal(res.isActuallyListening, true);
});

test('deriveMicStatus reports error clearly on denied permission or mic error message', () => {
  const denied = deriveMicStatus({
    micPermission: 'denied',
    micActive: false,
    micMuted: false,
    teacherState: 'idle',
    voiceServiceConfigured: true,
    sessionStatus: 'disconnected',
    micErrorMessage: null,
  });
  assert.equal(denied.status, 'error');
  assert.equal(denied.isActuallyListening, false);
  assert.ok(denied.labelAr.includes('مرفوض'));
});
