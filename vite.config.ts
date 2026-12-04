import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { readFileSync } from 'fs'
import { execFileSync } from 'child_process'

// La version de package.json, compilée dans le fichier : affichée en pied de
// page (voir AppShell) pour savoir ce qui tourne sans ouvrir les réglages.
const pkg = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as {
  version: string
}

// Le commit construit, à côté de la version (F-01) : IOZYTEST_COMMIT dans
// l'image Docker (.git n'y est pas copié), sinon git, sinon rien.
function buildCommit(): string {
  const fromEnv = (process.env.IOZYTEST_COMMIT ?? '').trim()
  if (fromEnv) return fromEnv.slice(0, 12)
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

export default defineConfig({
  plugins: [react()],
  // Le chemin sous lequel l'app est servie : '/' seul (Vercel, dev), ou
  // '/test/' quand le serveur Node la sert à côté d'IozyCore (voir
  // server/index.js et le Dockerfile). La même variable pilote le serveur.
  base: `${(process.env.IOZYTEST_BASE_PATH ?? '').replace(/\/+$/, '')}/`,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_COMMIT__: JSON.stringify(buildCommit()),
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 1000,
  },
  optimizeDeps: {
    include: [],
  },
  server: {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
    hmr: {
      overlay: true,
    },
  },
  preview: {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  },
})
