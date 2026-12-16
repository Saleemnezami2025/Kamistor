import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: true,
    // The sitemap and product feed are generated live by the API server
    proxy: {
      '/sitemap.xml': 'http://localhost:5000',
      '/llms.txt': 'http://localhost:5000',
      '/llms-full.txt': 'http://localhost:5000',
      '/feeds': 'http://localhost:5000',
      '/api/messages/unsubscribe': 'http://localhost:5000'
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    extensions: ['.mjs', '.js', '.jsx', '.ts', '.tsx', '.json']
  },
  optimizeDeps: {
    // Pre-bundle the lazily-loaded van animation player so the dev server doesn't
    // discover it mid-session and force a full page reload
    include: ['lottie-web/build/player/lottie_light', '@mediapipe/tasks-vision'],
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
}) 