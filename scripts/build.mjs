// Builds (no secrets here): the OpenAgents UI and connector, each with our patches applied.
//   node scripts/build.mjs <outDir>
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const out = path.resolve(process.argv[2])
fs.mkdirSync(out, { recursive: true })
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'muzmesh-'))
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' })
const read = (cmd, cwd) => execSync(cmd, { cwd }).toString().trim()
const patches = (kind) => fs.readdirSync(path.join(root, 'patches', kind)).filter((f) => f.endsWith('.patch')).sort()
  .map((f) => path.join(root, 'patches', kind, f))

const upstream = JSON.parse(process.env.UPSTREAM)

// UI: the exact commit OpenAgents currently ships to desktop apps.
const src = path.join(work, 'src')
run(`git clone --filter=blob:none --no-checkout https://github.com/openagents-org/openagents.git ${src}`)
run(`git checkout -q ${upstream.commit}`, src)
for (const p of patches('ui')) run(`git apply --3way "${p}"`, src)
const fe = path.join(src, 'workspace/frontend')
run('npm ci --no-audit --no-fund', fe)
run('npx tsc --noEmit', fe)
const tests = fs.readFileSync(path.join(root, 'patches/ui/tests.txt'), 'utf8').split(/\s+/).filter(Boolean)
if (tests.length) run(`npx vitest run ${tests.join(' ')}`, fe)
run('npm run build:desktop', fe)
fs.cpSync(path.join(fe, 'dist-desktop'), path.join(out, 'ui'), { recursive: true })
const now = Math.floor(Date.now() / 1000) * 1000
const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace('T', '.').slice(0, 15)
const info = JSON.parse(fs.readFileSync(path.join(out, 'ui/bundle-info.json'), 'utf8'))
fs.writeFileSync(path.join(out, 'ui/bundle-info.json'), JSON.stringify({
  ...info, version: `${stamp}-mm-${upstream.commit.slice(0, 7)}`, commit: upstream.commit, committedAt: now,
}, null, 2))

// Connector: the exact package npm serves, before and after our patches.
run(`npm pack @openagents-org/agent-launcher@${upstream.connector}`, work)
run(`tar -xzf openagents-org-agent-launcher-${upstream.connector}.tgz`, work)
const pkg = path.join(work, 'package')
run('git init -q && git add -A && git -c user.name=ci -c user.email=ci@localhost commit -qm base', pkg)
for (const p of patches('connector')) run(`git apply "${p}"`, pkg)
run('git add -A', pkg)
const files = read('git diff --cached --name-only', pkg).split('\n').filter(Boolean).map((name) => {
  if (name.endsWith('.js')) run(`node --check "${name}"`, pkg)
  let orig = null
  try { orig = execSync(`git show HEAD:"${name}"`, { cwd: pkg }).toString('base64') } catch {}
  return { name, orig, patched: fs.readFileSync(path.join(pkg, name)).toString('base64') }
})
fs.writeFileSync(path.join(out, 'connector.json'), JSON.stringify({ version: upstream.connector, files }))
console.log(`built UI for ${upstream.commit.slice(0, 7)} and connector ${upstream.connector} (${files.length} files)`)
