import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { firebaseEnvironment } from './src/firebase-env';

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  if (!isPreview) firebaseEnvironment(env, command === 'serve', mode);
  return {
    base: './',
    plugins: [react()],
  };
});
