import { describe, expect, it } from 'vitest';
import { firebaseEnvironment } from '../../src/firebase-env';

const valid = {
  VITE_FIREBASE_MODE: 'production',
  VITE_FIREBASE_API_KEY: 'AIza' + '0'.repeat(35),
  VITE_FIREBASE_AUTH_DOMAIN: 'talkshow-checkin.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'talkshow-checkin',
  VITE_FIREBASE_APP_ID: '1:1002255017732:web:000000',
  VITE_FIREBASE_STORAGE_BUCKET: 'talkshow-checkin.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '1002255017732',
};

describe('Firebase environment boundary', () => {
  it('requires a valid config for talkshow-checkin and keeps emulator out of a Pages build', () => {
    expect(firebaseEnvironment(valid, false, 'production').mode).toBe('production');
    expect(() => firebaseEnvironment({}, false, 'production')).toThrow('VITE_FIREBASE_PROJECT_ID');
    expect(() =>
      firebaseEnvironment({ ...valid, VITE_FIREBASE_PROJECT_ID: 'wrong-project' }, false, 'production'),
    ).toThrow('VITE_FIREBASE_PROJECT_ID');
    expect(() =>
      firebaseEnvironment({ ...valid, VITE_FIREBASE_MODE: 'emulator' }, false, 'production'),
    ).toThrow('Chế độ');
    expect(() =>
      firebaseEnvironment({ ...valid, VITE_USE_FIREBASE_EMULATOR: 'true' }, false, 'production'),
    ).toThrow('Chế độ');
  });

  it('keeps dev mock explicit and builds emulator measurements with an isolated project', () => {
    expect(firebaseEnvironment({}, true, 'development')).toEqual({ mode: 'local' });
    expect(firebaseEnvironment({}, false, 'emulator')).toMatchObject({
      mode: 'emulator',
      app: { projectId: 'demo-capstone' },
    });
    expect(() => firebaseEnvironment(valid, false, 'emulator')).toThrow('Chế độ');
  });
});
