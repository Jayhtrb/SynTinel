import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // In dev, /api goes to the SynTinel gateway (npm run gateway).
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
