import { readdirSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Lists the files the service worker saves for offline use. */
function offlineFiles(): Plugin {
  return {
    name: 'offline-files',
    apply: 'build',
    generateBundle(_, bundle) {
      const images = readdirSync('public/exercises').filter((file) => /\.(jpg|svg)$/.test(file)).map((file) => `exercises/${file}`)
      const assets = Object.keys(bundle).filter((file) => file.startsWith('assets/'))
      this.emitFile({ type: 'asset', fileName: 'offline-files.json', source: JSON.stringify([...assets, ...images]) })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), offlineFiles()],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
})
