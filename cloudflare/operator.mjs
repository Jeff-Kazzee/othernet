// Run once per installation. Only the digest goes to Cloudflare.
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const dir = new URL('../.othernet/', import.meta.url)
const file = new URL('cloudflare.operator.txt', dir)
mkdirSync(dir, { recursive: true, mode: 0o700 })
try {
  writeFileSync(file, randomBytes(32).toString('base64url')+'\n', { mode: 0o600, flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
}
const code = readFileSync(file, 'utf8').trim()
if (!/^[a-zA-Z0-9_-]{43}$/.test(code)) throw Error('Invalid Othernet operator file.')
console.log(createHash('sha256').update(code).digest('hex'))
