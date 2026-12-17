// Runs on each teammate's computer. Keeps our additions applied to the OpenAgents agent runtime.
//   node muzmesh-update.mjs              apply the signed patch for the installed version
//   node muzmesh-update.mjs --uninstall  put the original files back
import { createPublicKey, verify } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PUBLIC_KEY = 'MCowBQYDK2VwAyEAytyTKMHKwivZ8p1OVeLdUXKK5QeLjS0FphwyLZHdLzE='
const FEED = 'https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents/feed'
const home = os.homedir()
const dir = path.join(home, '.openagents', 'muzmesh')
const stateFile = path.join(dir, 'applied.json')
const log = (m) => console.log(`${new Date().toISOString()} ${m}`)
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return null } }
const pkg = ['node_modules', 'lib/node_modules']
  .map((p) => path.join(home, '.openagents', 'nodejs', p, '@openagents-org', 'agent-launcher'))
  .find((p) => fs.existsSync(path.join(p, 'package.json')))
if (!pkg) { log('OpenAgents agent runtime not found; open OpenAgents once, then this will retry'); process.exit(0) }
const version = readJson(path.join(pkg, 'package.json')).version
const same = (file, b64) => fs.existsSync(file) && b64 !== null && fs.readFileSync(file).equals(Buffer.from(b64, 'base64'))
const inside = (name) => {
  const f = path.resolve(pkg, name)
  if (!f.startsWith(path.resolve(pkg, 'src') + path.sep)) throw new Error(`refusing to touch ${name}`)
  return f
}
const prev = readJson(stateFile)

if (process.argv.includes('--uninstall')) {
  if (prev && prev.version === version) {
    for (const f of prev.files) {
      if (f.orig === null) fs.rmSync(inside(f.name), { force: true })
      else fs.writeFileSync(inside(f.name), Buffer.from(f.orig, 'base64'))
    }
    log('original files restored')
  }
  fs.rmSync(stateFile, { force: true })
  process.exit(0)
}

const res = await fetch(`${FEED}/connector/${version}.json`)
if (res.status === 404) { log(`no MuzMesh build for runtime ${version} yet; leaving it as is`); process.exit(0) }
if (!res.ok) throw new Error(`feed answered ${res.status}`)
const doc = await res.json()
const key = createPublicKey({ key: Buffer.from(PUBLIC_KEY, 'base64'), format: 'der', type: 'spki' })
if (!verify(null, Buffer.from(doc.payload), key, Buffer.from(doc.signature, 'base64'))) throw new Error('bad signature; nothing changed')
const release = JSON.parse(doc.payload)
if (release.version !== version) throw new Error('feed is for another version; nothing changed')
const ours = prev && prev.version === version ? prev.files : []
for (const f of release.files) {
  const file = inside(f.name)
  const known = same(file, f.orig) || same(file, f.patched) || ours.some((o) => o.name === f.name && same(file, o.patched))
  if (!known && (f.orig !== null || fs.existsSync(file))) { log(`${f.name} is not a version we know; nothing changed`); process.exit(0) }
}
if (release.files.every((f) => same(inside(f.name), f.patched))) log(`up to date (runtime ${version})`)
else {
  for (const f of release.files) {
    const file = inside(f.name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file + '.muzmesh-new', Buffer.from(f.patched, 'base64'))
    fs.renameSync(file + '.muzmesh-new', file)
  }
  log(`applied MuzMesh additions to runtime ${version}; active after OpenAgents is reopened`)
}
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(stateFile, JSON.stringify(release))
