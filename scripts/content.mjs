// Résumé content has one source: the Constellation portfolio next door. `sync` copies it here, `check` reports drift.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = process.env.CONTENT_SOURCE ?? join(root, '../portfolio1-constellation')
const files = ['src/content/types.ts', 'src/content/portfolio.ts', 'src/content/caseStudies.ts', 'src/content/descriptions.ts', 'public/resume.pdf']
const lock = join(root, 'src/content/content.lock.json')
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16)
const mode = process.argv[2]

/** The content as the site sees it, and where each part of it stands in the 3D world. */
async function look() {
  const { runnerImport } = await import('vite'), get = async (file) => (await runnerImport(join(root, file), { root, configFile: false, logLevel: 'error' })).module
  return { ...(await get('src/world/places.ts')), ...(await get('src/world/report.ts')) }
}

if (mode === 'sync') {
  if (!existsSync(source)) throw new Error(`No content source at ${source}. Set CONTENT_SOURCE.`)
  const before = existsSync(lock) ? await look().catch(() => null) : null
  for (const f of files) {
    mkdirSync(dirname(join(root, f)), { recursive: true })
    copyFileSync(join(source, f), join(root, f))
  }
  writeFileSync(lock, JSON.stringify(Object.fromEntries(files.map((f) => [f, hash(join(root, f))])), null, 2) + '\n')
  console.log(`content: ${files.length} files copied from ${source}`)
  console.log((await look()).report(before?.names() ?? []))
} else {
  const locked = JSON.parse(readFileSync(lock, 'utf8'))
  // Edited here by hand: always wrong, wherever the build runs.
  const edited = files.filter((f) => hash(join(root, f)) !== locked[f])
  // Behind the source: only visible where both projects are on the same machine.
  const behind = existsSync(source) ? files.filter((f) => hash(join(source, f)) !== locked[f]) : []
  if (edited.length || behind.length) {
    if (edited.length) console.error(`content: edited here instead of in the source: ${edited.join(', ')}`)
    if (behind.length) console.error(`content: the source has changed: ${behind.join(', ')}`)
    console.error('Run `npm run content:sync`.')
    process.exit(1)
  }
  console.log('content: in step with the source')
}
