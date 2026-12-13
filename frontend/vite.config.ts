import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { readFileSync } from 'node:fs'

const apk = 'downloads/VolleyHub-1.2.apk'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'download-android',
      apply: (_, env) => env.command === 'build' && env.mode !== 'offline',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: apk, source: readFileSync(path.resolve(__dirname, apk)) })
      },
    },
  ],
  server: {
    host: true,
    fs: { allow: [__dirname, path.resolve(__dirname, "../packages/domain")] },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
