// Keep the Worker self-contained. Only browser assets from the distribution
// allowlist can be served. No working directories or environment files are read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { appFiles } from '../install.mjs'

const assets = Object.fromEntries(appFiles
  .filter(name => name.startsWith('public/'))
  .map(name => [name.slice(6), readFileSync(new URL('../'+name, import.meta.url), 'utf8')]))
const out = new URL('./.wrangler/', import.meta.url)
mkdirSync(out, { recursive: true })
writeFileSync(new URL('assets.mjs', out), 'export default '+JSON.stringify(assets)+'\n')
