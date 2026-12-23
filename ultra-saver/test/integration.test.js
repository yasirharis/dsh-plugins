import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Ledger } from '../lib/ledger.js'
import { OriginalStore, RTK_FILTERS, RtkRunner } from '../lib/rtk.js'
import { transformToolResult } from '../lib/tool-transform.js'
import { buildStats } from '../lib/report.js'
import { normalizeConfig } from '../lib/config.js'
import { cavemanSection } from '../lib/caveman.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const RTK = join(ROOT, 'vendor', 'rtk', process.platform === 'win32' ? 'rtk.exe' : 'rtk')

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ultra-saver-integration-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('the vendored RTK binary is pinned, reports its version, and serves gain JSON', async t => {
  assert.equal(existsSync(RTK), true)
  const metadata = JSON.parse(readFileSync(join(ROOT, 'vendor', 'rtk', 'vendor.json'), 'utf8').replace(/^\uFEFF/u, ''))
  assert.equal(metadata.version, '1.4.0')
  const hash = createHash('sha256').update(readFileSync(RTK)).digest('hex')
  assert.equal(hash, metadata.sha256)
  const runner = new RtkRunner({ executable: RTK, timeoutMs: 5000 })
  t.after(() => runner.dispose())
  const version = await runner.run(['--version'])
  assert.equal(version.ok, true)
  assert.match(version.stdout, /rtk 1\.4\.0/)
  const gain = await runner.gain()
  assert.equal(gain.ok, true)
  assert.equal(typeof gain.summary.total_commands, 'number')
  assert.equal(typeof gain.summary.total_saved, 'number')
})

test('the vendored RTK accepts every filter advertised by the plugin', async t => {
  const runner = new RtkRunner({ executable: RTK, timeoutMs: 5000 })
  t.after(() => runner.dispose())
  for (const filter of RTK_FILTERS) {
    const result = await runner.pipe(filter, '')
    assert.notEqual(result.code, 'unknown-filter', filter)
    assert.doesNotMatch(result.stderr, /Unknown filter/)
  }
})

test('real RTK filters preserve decisive facts in representative outputs', async t => {
  const runner = new RtkRunner({ executable: RTK, timeoutMs: 5000 })
  t.after(() => runner.dispose())

  const log = Array.from({ length: 80 }, (_, i) => `commit ${String(i).padStart(7, 'a')} Author: Dev Date: now message text ${i}`).join('\n') + '\n'
  const compactLog = await runner.pipe('git-log', log)
  assert.equal(compactLog.ok, true)
  assert.ok(compactLog.stdout.length < log.length)
  assert.match(compactLog.stdout, /commit aaaaaa0/)
  assert.match(compactLog.stdout, /omitted/)

  const diff = [
    'diff --git a/a.js b/a.js', 'index 123..456 100644', '--- a/a.js', '+++ b/a.js',
    '@@ -1,2 +1,3 @@', ' context line', '-old line', '+new line', '+added line', '',
  ].join('\n')
  const compactDiff = await runner.pipe('git-diff', diff)
  assert.match(compactDiff.stdout, /-old line/)
  assert.match(compactDiff.stdout, /\+new line/)
  assert.match(compactDiff.stdout, /\+added line/)
  assert.match(compactDiff.stdout, /context line/)

  const grep = Array.from({ length: 100 }, (_, i) => `src/file${i % 5}.js:${i + 1}:let found = ${i};`).join('\n') + '\n'
  const compactGrep = await runner.pipe('grep', grep)
  assert.match(compactGrep.stdout, /100 matches in 5F/)
  assert.match(compactGrep.stdout, /src\/file0\.js/)
  assert.match(compactGrep.stdout, /src\/file4\.js/)

  const pytest = '=== test session starts ===\ncollected 12 items\ntests/test_a.py ............ [100%]\n=== 12 passed in 1.23s ===\n'
  const compactPytest = await runner.pipe('pytest', pytest)
  assert.match(compactPytest.stdout, /12 passed in 1\.23s/)
})

test('end-to-end RTK delivery keeps the exact original recoverable and records real savings', async t => {
  const dataDir = temp(t)
  const config = normalizeConfig({ dataDir, rtkPath: RTK, rtkMinInputBytes: 100 }, ROOT, { homeDir: dataDir, platform: process.platform })
  const ledger = new Ledger(dataDir)
  const store = new OriginalStore(join(dataDir, 'originals'))
  const runner = new RtkRunner({ executable: RTK, timeoutMs: 5000 })
  t.after(() => runner.dispose())
  const original = Array.from({ length: 80 }, (_, i) => `commit ${String(i).padStart(7, 'a')} Author: Dev Date: now message text ${i}`).join('\n') + '\n'
  const decision = { kind: 'accept', other: 'kept' }
  const transformed = await transformToolResult({
    exec: {
      name: 'pwsh',
      arguments: { command: 'git log -n 80' },
      signal: new AbortController().signal,
    },
    result: {
      isError: false,
      value: {
        kind: 'foreground', exitCode: 0, timedOut: false, aborted: false, signal: null,
        stdout: { truncated: false }, stderr: { truncated: false },
      },
      content: [{ type: 'text', text: original }],
    },
    decision,
    config,
    runner,
    ledger,
    store,
  })
  assert.notEqual(transformed, decision)
  assert.equal(transformed.other, 'kept')
  const delivered = transformed.content[0].text
  assert.ok(Buffer.byteLength(delivered, 'utf8') < Buffer.byteLength(original, 'utf8'))
  const match = /full original: (.+?)\]\s*$/u.exec(delivered)
  assert.ok(match)
  assert.equal(readFileSync(match[1], 'utf8'), original)
  const snapshot = ledger.snapshot()
  assert.equal(snapshot.rtk.attempts, 1)
  assert.equal(snapshot.rtk.applied, 1)
  assert.equal(snapshot.rtk.deliveredBytes, Buffer.byteLength(delivered, 'utf8'))
  const stats = buildStats({
    snapshot,
    config,
    promptText: cavemanSection(config.cavemanLevel),
    officialGain: null,
  })
  assert.equal(stats.rtk.scoped.savedBytes, snapshot.rtk.originalBytes - snapshot.rtk.deliveredBytes)
  assert.ok(stats.rtk.scoped.savedBytes > 0)
})

test('plugin runtime code has no network client, provider hook, or proxy mutation', () => {
  const sources = [
    join(ROOT, 'index.js'),
    join(ROOT, 'client.js'),
    ...readdirSync(join(ROOT, 'lib')).filter(name => name.endsWith('.js')).map(name => join(ROOT, 'lib', name)),
  ]
  const joined = sources.map(path => readFileSync(path, 'utf8')).join('\n')
  for (const prohibited of [
    'node:http', 'node:https', 'node:net', 'node:dns', 'node:tls', 'node:http2',
    'http.request', 'https.request', 'fetch(', 'XMLHttpRequest', 'WebSocket',
    'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY',
    'llm/stream', 'llm-pi-ai/request-headers', 'agent/request', 'setProxy',
  ]) {
    assert.equal(joined.includes(prohibited), false, `runtime source unexpectedly contains ${prohibited}`)
  }
  const patch = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /^- insert:/m)
  assert.doesNotMatch(patch, /override|provider|llm|proxy|certificate/i)
  const manifest = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.exports['.'], './index.js')
  assert.equal(manifest.exports['./client'], './client.js')
})
