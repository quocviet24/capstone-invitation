type Environment = Record<string, unknown>;

const projectId = 'talkshow-checkin';
const authDomain = 'talkshow-checkin.firebaseapp.com';
const sender = '1002255017732';
const emulatorProject = 'demo-capstone';

export function firebaseEnvironment(env: Environment, development: boolean, buildMode: string) {
  const mode =
    env.VITE_FIREBASE_MODE ||
    (buildMode === 'emulator' ? 'emulator' : development ? 'local' : 'production');
  if (mode === 'local' && development) return { mode } as const;
  if (mode === 'emulator' && (development || buildMode === 'emulator')) {
    return {
      mode,
      app: {
        apiKey: 'demo-capstone-local',
        authDomain: emulatorProject + '.firebaseapp.com',
        projectId: emulatorProject,
        appId: emulatorProject,
      },
    } as const;
  }
  if (mode !== 'production' || buildMode === 'emulator' || env.VITE_USE_FIREBASE_EMULATOR === 'true') {
    throw new Error('Chế độ Firebase không hợp lệ cho bản build này.');
  }

  const app = {
    apiKey: String(env.VITE_FIREBASE_API_KEY ?? '').trim(),
    authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
    projectId: String(env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
    appId: String(env.VITE_FIREBASE_APP_ID ?? '').trim(),
    messagingSenderId: String(env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
    storageBucket: String(env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim() || undefined,
  };
  const fields = [
    ['VITE_FIREBASE_API_KEY', /^AIza[A-Za-z0-9_-]{35}$/.test(app.apiKey)],
    ['VITE_FIREBASE_AUTH_DOMAIN', app.authDomain === authDomain],
    ['VITE_FIREBASE_PROJECT_ID', app.projectId === projectId],
    ['VITE_FIREBASE_APP_ID', new RegExp('^1:' + sender + ':web:[0-9a-f]+$').test(app.appId)],
    ['VITE_FIREBASE_MESSAGING_SENDER_ID', app.messagingSenderId === sender],
    [
      'VITE_FIREBASE_STORAGE_BUCKET',
      !app.storageBucket || app.storageBucket === projectId + '.firebasestorage.app',
    ],
  ] as const;
  const errors = fields.filter(([, valid]) => !valid).map(([field]) => field);
  if (errors.length)
    throw new Error('Kiểm tra cấu hình Firebase talkshow-checkin: ' + errors.join(', '));
  return {
    mode,
    app,
    appCheckSiteKey: String(env.VITE_FIREBASE_APP_CHECK_SITE_KEY ?? '').trim(),
  } as const;
}
