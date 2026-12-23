import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { readFileSync } from 'node:fs'

const gradle = readFileSync(path.resolve(__dirname, 'android/app/build.gradle'), 'utf8')
const versionName = gradle.match(/versionName\s+"([^"]+)"/)![1]
const versionCode = Number(gradle.match(/versionCode\s+(\d+)/)![1])
const apk = 'downloads/VolleyHub-' + versionName + '.apk'

export default defineConfig({
  define: {
    'import.meta.env.VITE_ANDROID_VERSION': JSON.stringify(versionName),
    'import.meta.env.VITE_ANDROID_CODE': JSON.stringify(versionCode),
  },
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
    fs: { allow: [__dirname, path.resolve(__dirname, "../packages/domain"), path.resolve(__dirname, "../backend/src/fases-torneio/suico.ts")] },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
