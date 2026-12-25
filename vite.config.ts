import { defineConfig } from 'vite'
import RubyPlugin from 'vite-plugin-ruby'

export default defineConfig({
  plugins: [
    RubyPlugin(),
  ],
  worker: { format: 'es' }, // the Pali world's voices load onnxruntime when they start
  build: {
    // Three.js makes the Kenney Mini bundle ~650 kB (165 kB gzipped); the Mingle Town shell stays tiny.
    chunkSizeWarningLimit: 800,
  },
})
