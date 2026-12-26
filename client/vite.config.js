import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // The video call (LiveKit) is its own chunk, loaded only when a visit
    // opens; it is about 200 kB gzipped.
    chunkSizeWarningLimit: 800,
  },
})
