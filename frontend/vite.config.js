import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // 'base' defaults to '/' which is correct for Railway
  build: {
    outDir: 'dist',       // Express serves from frontend/dist
    emptyOutDir: true
  }
})
