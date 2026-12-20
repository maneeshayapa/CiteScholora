import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { configureResearchMiddleware } from './server/research.mjs'

// Relative base so the same build loads inside Tauri and Capacitor shells.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'research-service',
      configureServer: configureResearchMiddleware,
      configurePreviewServer: configureResearchMiddleware,
    },
  ],
  clearScreen: false,
  build: {
    rollupOptions: {
      output: {
        // Tesseract resolves the model by language code inside the worker.
        assetFileNames: ({ names }) =>
          names.includes('eng.traineddata.gz')
            ? 'assets/ocr/[name][extname]'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ['**/.cache/**', '**/src-tauri/**'] },
  },
})
