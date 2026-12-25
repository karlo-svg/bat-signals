import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built files work from any folder they are hosted in.
export default defineConfig({ base: './',
  define: { __RELAY__: 'false' }, plugins: [react()] });
