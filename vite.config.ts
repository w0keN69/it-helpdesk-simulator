import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Relative base so the same build works on GitHub Pages, any sub-path, or a plain file server.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900, // The tickets are text and compress to less than a third.
    // Separate files, so a small change to the app does not make learners download every scenario again.
    rollupOptions: { output: { manualChunks: (id) => (id.includes('/node_modules/react') || id.includes('/node_modules/scheduler') ? 'react' : id.includes('/src/scenarios/') || id.includes('/src/content/') ? 'content' : undefined) } },
  },
  test: { environment: 'node', include: ['tests/**/*.test.{ts,tsx}'] },
})
