import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// During local dev we proxy `/api` to the FastAPI backend so the frontend can
// call relative URLs (avoids CORS/config drift between dev and prod).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY || 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
