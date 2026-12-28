// node tools/build.mjs [--dev]: src, fonts and media -> dist/index.html and dist/a/<name>.<hash>.<ext>
// Files of the page come from media/ (films, atlases, music; not in the repository), from src/paper and src/photos, and from fonts/. What media/ does not have is taken from dev/, the stand-ins of whoever works on the page.
import { build, transform } from 'esbuild'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const APP = path.dirname(path.dirname(new URL(import.meta.url).pathname)), dev = process.argv.includes('--dev'), out = path.resolve(APP, process.env.OUT ?? 'dist'), A = out + '/a', used = new Set(), FILES = {}, stand = []
fs.mkdirSync(A, { recursive: true })
const put = (name, data) => { const e = path.extname(name), f = `${path.basename(name, e)}.${crypto.createHash('sha1').update(data).digest('hex').slice(0, 8)}${e}`; used.add(f); if (!fs.existsSync(`${A}/${f}`)) fs.writeFileSync(`${A}/${f}`, data); return f }
const walk = (dir, at = '') => (fs.existsSync(path.join(dir, at)) ? fs.readdirSync(path.join(dir, at)).filter((f) => f[0] !== '.').flatMap((f) => (fs.statSync(path.join(dir, at, f)).isDirectory() ? walk(dir, path.join(at, f)) : [path.join(at, f)])) : [])
for (const [dir, want] of [['media', /./], ['src', /^(paper|photos|blocks)\/[^/]+\.(bin|webp|png|jpg|m4a|mp4|woff2)$/], ['fonts', /\.woff2$/], ['dev', /./]]) for (const f of walk(APP + '/' + dir)) if (want.test(f) && !FILES[f]) { FILES[f] = put(f, fs.readFileSync(path.join(APP, dir, f))); if (dir === 'dev') stand.push(f) }
// a look that is not there yet is played by a plain one
const plain = { name: 'plain', setup(b) { b.onResolve({ filter: /^\.\/(paper|photos)$/ }, (q) => (fs.existsSync(`${q.resolveDir}/${q.path}/index.ts`) ? undefined : (console.log('NOTE', q.path, 'is played by src/plain.ts'), { path: APP + '/src/plain.ts' }))) } }
const r = await build({ entryPoints: [APP + '/src/main.ts'], bundle: true, minify: !dev, write: false, format: 'esm', target: ['safari16.4', 'chrome111'], legalComments: 'none', define: { FILES: JSON.stringify(FILES) }, plugins: [plain] })
const js = r.outputFiles[0].contents, name = put('app.js', js), sheets = ['src/style.css', ...['blocks', 'paper', 'photos'].map((l) => `src/${l}/style.css`)].filter((f) => fs.existsSync(APP + '/' + f))
const css = (await transform(sheets.map((f) => fs.readFileSync(APP + '/' + f, 'utf8')).join('\n').replace(/url\(\/([^)]+)\)/g, (_, f) => `url(a/${FILES[f] ?? f})`), { loader: 'css', minify: !dev, target: ['safari16.4', 'chrome111'] })).code
for (const f of fs.readdirSync(A)) if (!used.has(f)) fs.rmSync(`${A}/${f}`)
const site = process.env.SITE ?? ''   // the full address, for the preview picture
fs.writeFileSync(out + '/index.html', fs.readFileSync(APP + '/src/index.html', 'utf8').replace(/\{\{(\w+):?([^}]*)\}\}/g, (_, k, f) => (k === 'site' ? site + 'a/' + (FILES[f] ?? f) : k === 'file' ? 'a/' + (FILES[f] ?? f) : k === 'css' ? css : k === 'js' ? 'a/' + name : '')))
fs.writeFileSync(out + '/_headers', '/a/*\n  Cache-Control: public, max-age=31536000, immutable\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n')
// the rights of others: the typefaces, the network that finds people in photos, the photos of the sample year
const LAW = [['TYPEFACE OF BLOCKS: RUBIK', 'fonts/Rubik-OFL.txt'], ['TYPEFACE OF PHOTOS: GOOGLE SANS FLEX', 'fonts/GoogleSansFlex-OFL.txt'], ['TYPEFACE OF PAPER: SOURCE SERIF 4', 'src/paper/OFL.txt'], ['THE NETWORK THAT FINDS PEOPLE IN PHOTOS', 'src/photos/person.txt'], ['ITS LICENSE', 'src/photos/Apache-2.0.txt'], ['THE PHOTOS OF THE SAMPLE YEAR', 'src/photos/sample.txt']]
fs.writeFileSync(out + '/licenses.txt', LAW.map(([t, f]) => `${t}\n${'='.repeat(t.length)}\n\n${fs.readFileSync(APP + '/' + f, 'utf8').trim()}\n`).join('\n\n'))
const size = (t) => Object.entries(FILES).filter(([f]) => t.test(f)).reduce((n, [, f]) => n + fs.statSync(`${A}/${f}`).size, 0), mb = (n) => (n / 1e6).toFixed(1) + ' MB'
console.log(name, (js.length / 1024).toFixed(1) + ' KB, css', (css.length / 1024).toFixed(1) + ' KB, fonts', (size(/^\w+\.woff2/) / 1024).toFixed(0) + ' KB, films', mb(size(/^blocks\/(?!.*_h264).*mp4/)), '+ h264', mb(size(/_h264\.mp4/)), ', paper', mb(size(/^paper/)), ', music', mb(size(/^music/)), stand.length ? `, ${stand.length} stand-ins from dev/` : '')
