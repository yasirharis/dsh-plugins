import test from 'node:test'
import assert from 'node:assert/strict'
import { transformToolResult } from '../lib/tool-transform.js'

function fixture(overrides = {}) {
  const decision = { kind: 'accept', marker: 'preserve' }
  const exec = {
    name: 'pwsh',
    arguments: { command: 'git status' },
    signal: new AbortController().signal,
    ...overrides.exec,
  }
  const text = '?? one.txt\n'.repeat(12)
  const result = {
    isError: false,
    value: {
      kind: 'foreground',
      exitCode: 0,
      timedOut: false,
      aborted: false,
      signal: null,
      stdout: { truncated: false },
      stderr: { truncated: false },
    },
    content: [{ type: 'text', text }],
    ...overrides.result,
  }
  const config = { rtkEnabled: true, rtkMinInputBytes: 1, rtkMaxInputBytes: 200000, ...overrides.config }
  const records = []
  const ledger = { recordRtk(record) { records.push(record) } }
  const removed = []
  const saves = []
  const store = {
    save(value) {
      saves.push(value)
      return 'C:\\raw\\original.txt'
    },
    remove(path) { removed.push(path) },
  }
  const calls = []
  const runner = {
    async pipe(filter, input, signal) {
      calls.push({ filter, input, signal })
      return { ok: true, stdout: 'compressed output' }
    },
  }
  return {
    values: { exec, result, decision, config, ledger, store, runner },
    decision, records, removed, saves, calls, text,
    ...overrides.patch,
  }
}

test('non-candidates and skipped candidates preserve the original decision', async () => {
  const f = fixture()
  f.values.config.rtkEnabled = false
  assert.equal(await transformToolResult(f.values), f.decision)
  assert.equal(f.records.length, 0)

  const small = fixture()
  small.values.config.rtkMinInputBytes = 1000
  assert.equal(await transformToolResult(small.values), small.decision)
  assert.deepEqual(small.records[0], {
    filter: 'git-status',
    applied: false,
    reason: 'too-small',
    originalBytes: 132,
    deliveredBytes: 132,
  })

  const aborted = fixture()
  const controller = new AbortController()
  controller.abort()
  aborted.values.exec.signal = controller.signal
  assert.equal(await transformToolResult(aborted.values), aborted.decision)
  assert.equal(aborted.records[0].reason, 'aborted')
  assert.equal(aborted.calls.length, 0)
})

test('an applied RTK filter adds the original pointer and preserves other decision fields', async () => {
  const f = fixture()
  const transformed = await transformToolResult(f.values)
  assert.notEqual(transformed, f.decision)
  assert.equal(transformed.kind, 'accept')
  assert.equal(transformed.marker, 'preserve')
  assert.equal(transformed.content.length, 1)
  assert.equal(transformed.content[0].type, 'text')
  assert.equal(
    transformed.content[0].text,
    'compressed output\n\n[ultra-saver: condensed; full original: C:\\raw\\original.txt]\n',
  )
  assert.deepEqual(f.records, [{
    filter: 'git-status',
    applied: true,
    reason: null,
    originalBytes: 132,
    deliveredBytes: Buffer.byteLength(transformed.content[0].text, 'utf8'),
  }])
  assert.deepEqual(f.saves, [f.text])
  assert.equal(f.calls[0].filter, 'git-status')
  assert.equal(f.calls[0].input, f.text)
  assert.equal(f.calls[0].signal, f.values.exec.signal)
  assert.equal(f.removed.length, 0)
})

test('RTK failures, empty output, unchanged output, and larger delivery all fall back', async () => {
  const variants = [
    [{ ok: false, code: 'timeout' }, 'timeout'],
    [{ ok: false }, 'rtk-error'],
    [{ ok: true, stdout: '' }, 'empty'],
    [{ ok: true, stdout: '?? one.txt\n'.repeat(12) }, 'unchanged'],
  ]
  for (const [outcome, reason] of variants) {
    const f = fixture()
    f.values.runner.pipe = async () => outcome
    assert.equal(await transformToolResult(f.values), f.decision)
    assert.equal(f.records[0].applied, false)
    assert.equal(f.records[0].reason, reason)
  }

  const tooBig = fixture()
  tooBig.values.runner.pipe = async () => ({ ok: true, stdout: 'x'.repeat(1000) })
  assert.equal(await transformToolResult(tooBig.values), tooBig.decision)
  assert.equal(tooBig.records[0].reason, 'not-smaller')
  assert.equal(tooBig.removed[0], 'C:\\raw\\original.txt')
})

test('storage or accounting failures fail open silently', async () => {
  const saveFails = fixture()
  saveFails.values.store.save = () => { throw new Error('disk full') }
  assert.equal(await transformToolResult(saveFails.values), saveFails.decision)
  assert.equal(saveFails.records[0].reason, 'io-error')

  const removeNeeded = fixture()
  removeNeeded.values.store.save = () => 'C:\\raw\\full.txt'
  removeNeeded.values.runner.pipe = async () => ({ ok: true, stdout: 'x'.repeat(1000) })
  removeNeeded.values.store.remove = () => { throw new Error('unlink failed') }
  await assert.rejects(() => transformToolResult(removeNeeded.values), /unlink failed/)

  const ledgerOnce = fixture()
  let calls = 0
  ledgerOnce.values.ledger.recordRtk = record => {
    calls += 1
    if (calls === 1) throw new Error('ledger rejected applied record')
    ledgerOnce.records.push(record)
  }
  assert.equal(await transformToolResult(ledgerOnce.values), ledgerOnce.decision)
  assert.equal(ledgerOnce.records[0].reason, 'io-error')
  assert.equal(ledgerOnce.removed[0], 'C:\\raw\\original.txt')

  const ledgerTwice = fixture()
  ledgerTwice.values.ledger.recordRtk = () => { throw new Error('ledger full') }
  assert.equal(await transformToolResult(ledgerTwice.values), ledgerTwice.decision)
  assert.equal(ledgerTwice.removed[0], 'C:\\raw\\original.txt')
})
