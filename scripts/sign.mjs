// Signs a build into the feed folder. Runs in its own job: no upstream code executes next to the key.
//   node scripts/sign.mjs <buildDir> <feedDir>
import { createHash, createPrivateKey, sign } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

const [build, feed] = process.argv.slice(2).map((p) => path.resolve(p))
const key = createPrivateKey(process.env.SIGNING_KEY)
const signed = (obj) => {
  const payload = JSON.stringify(obj)
  return JSON.stringify({ payload, signature: sign(null, Buffer.from(payload), key).toString('base64') }, null, 2)
}
function tar(files) {
  const blocks = []
  const put = (h, off, len, v) => { const b = Buffer.from(v); if (b.length > len) throw new Error(`tar field too long: ${v}`); b.copy(h, off) }
  for (const { name, data } of files) {
    let prefix = '', base = name
    if (Buffer.byteLength(name) > 100) {
      let i = name.indexOf('/')
      while (i >= 0 && Buffer.byteLength(name.slice(i + 1)) > 100) i = name.indexOf('/', i + 1)
      if (i < 0) throw new Error(`path too long: ${name}`)
      prefix = name.slice(0, i); base = name.slice(i + 1)
    }
    const h = Buffer.alloc(512)
    const oct = (off, len, n) => put(h, off, len, `${n.toString(8).padStart(len - 1, '0')}\0`)
    put(h, 0, 100, base); oct(100, 8, 0o644); oct(108, 8, 0); oct(116, 8, 0); oct(124, 12, data.length); oct(136, 12, 0)
    h.fill(0x20, 148, 156); h[156] = 0x30
    put(h, 257, 6, 'ustar\0'); put(h, 263, 2, '00'); put(h, 345, 155, prefix)
    put(h, 148, 8, `${h.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0')}\0 `)
    blocks.push(h, data, Buffer.alloc((512 - (data.length % 512)) % 512))
  }
  blocks.push(Buffer.alloc(1024))
  return Buffer.concat(blocks)
}
const ui = path.join(build, 'ui')
const files = fs.readdirSync(ui, { recursive: true }).map((n) => n.split(path.sep).join('/'))
  .filter((n) => fs.lstatSync(path.join(ui, n)).isFile()).sort()
  .map((name) => ({ name, data: fs.readFileSync(path.join(ui, name)) }))
const info = JSON.parse(fs.readFileSync(path.join(ui, 'bundle-info.json'), 'utf8'))
if (!/^[0-9A-Za-z][0-9A-Za-z._-]{0,79}$/.test(info.version)) throw new Error('bad version')
const archive = gzipSync(tar(files), { level: 9 })
const sha256 = createHash('sha256').update(archive).digest('hex')
fs.rmSync(path.join(feed, 'ui'), { recursive: true, force: true })
fs.mkdirSync(path.join(feed, 'ui', info.version), { recursive: true })
const rel = `${info.version}/workspace-${sha256.slice(0, 16)}.tar.gz`
fs.writeFileSync(path.join(feed, 'ui', rel), archive)
const { schema, version, commit, committedAt, minHostApi } = info
fs.writeFileSync(path.join(feed, 'ui/latest.json'), signed({ schema, version, commit, committedAt, minHostApi, archive: rel, sha256, size: archive.length }))
const c = JSON.parse(fs.readFileSync(path.join(build, 'connector.json'), 'utf8'))
if (!/^[0-9]+\.[0-9]+\.[0-9]+$/.test(c.version)) throw new Error('bad connector version')
fs.mkdirSync(path.join(feed, 'connector'), { recursive: true })
fs.writeFileSync(path.join(feed, 'connector', `${c.version}.json`), signed(c))
fs.writeFileSync(path.join(feed, 'state.json'), process.env.STATE)
console.log(`signed ${version} and connector ${c.version}`)
