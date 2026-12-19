import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Public sharing through a tunnel: allow the tunnel hostnames (Vite blocks unknown hosts by default).
  preview: {
    allowedHosts: ['.trycloudflare.com', '.devtunnels.ms'],
  },
})
