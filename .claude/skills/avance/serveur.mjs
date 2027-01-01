// Sert le dernier build sur http://localhost:3101 avec une copie de data/ :
// une partie d'essai n'écrit jamais dans les vraies données.
// Usage, depuis la racine : npm run build && node .claude/skills/avance/serveur.mjs
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const copy = path.join(root, 'avance.local', 'data')
if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  throw new Error('dist/ absent : lancer « npm run build » depuis la racine du dépôt')
}
fs.rmSync(copy, { recursive: true, force: true })
fs.cpSync(path.join(root, 'data'), copy, { recursive: true })

const files = {
  QUESTIONS_FILE: 'questions.json',
  CATEGORIES_FILE: 'categories.json',
  ACCOUNTS_FILE: 'accounts.json',
  EVENINGS_FILE: 'evenings.json',
  EXTRACT_STATS_FILE: 'extract-stats.json',
  LINK_CHECKS_FILE: 'link-checks.json',
  TRASH_FILE: 'trash.json',
  PROPOSALS_FILE: 'proposals.json',
  IOZYTEST_SKINS_DIR: 'skins',
}
for (const [name, file] of Object.entries(files)) process.env[name] = path.join(copy, file)
// Jamais la base en ligne, même si le terminal en porte les clés
delete process.env.UPSTASH_REDIS_REST_URL
delete process.env.UPSTASH_REDIS_REST_TOKEN
Object.assign(process.env, {
  PORT: '3101',
  IOZYTEST_BASE_PATH: '',
  IOZYTEST_STATIC_DIR: path.join(root, 'dist'),
  LINK_CHECK_INTERVAL_HOURS: '0',
})
await import(new URL('../../../server/index.js', import.meta.url).href)
