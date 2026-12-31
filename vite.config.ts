import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  base: '/skillup-pro/',
  plugins: [react()],
  resolve: { alias: { 'lucide-react': fileURLToPath(new URL('./src/lib/icons.ts', import.meta.url)) } },
  build: { sourcemap: false },
})
