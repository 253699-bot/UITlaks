import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const alias = (dir: string) => fileURLToPath(new URL(`./src/${dir}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@core': alias('core'),
      '@shared': alias('shared'),
      '@landing': alias('landing'),
      '@auth': alias('auth'),
      '@dashboard': alias('dashboard'),
      '@content': alias('content'),
    },
  },
});
