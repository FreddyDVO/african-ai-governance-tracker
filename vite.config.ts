import { defineConfig } from 'vite';

// Served at research.frederickcoleman.com/ai-governance/ through a rewrite in
// the Praxium Vercel project, so assets must live under the same prefix.
export default defineConfig({
  base: '/ai-governance/',
  build: { outDir: 'dist/ai-governance', emptyOutDir: true },
});
