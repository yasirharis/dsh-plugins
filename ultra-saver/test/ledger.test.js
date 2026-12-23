import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Ledger } from '../lib/ledger.js'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ultra-saver-ledger-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('Ledger starts empty and records provider usage without double counting', t => {
  const dir = fixture(t)
  let clock = 1000
  const ledger = new Ledger(dir, { now: () => ++clock })
  assert.equal(ledger.snapshot().startedAt, 1001)
  assert.equal(ledger.recordUsage('s1', 1, {
    inputTokens: 100,
    outputTokens: 40,
    cacheReadTokens: 25,
    cacheWriteTokens: 5,
    reasoningTokens: 10,
    totalTokens: 999,
  }, 12, 8), true)
  assert.equal(ledger.recordUsage('s1', 1, { outputTokens: 1000 }, 999), false)
  assert.equal(ledger.recordUsage('s1', 0, null, 99), false)
  assert.equal(ledger.recordUsage('s1', 2, null, 7), true)
  assert.equal(ledger.recordUsage('', 3, null, 4), false)
  assert.equal(ledger.recordUsage('s2', 0, { inputTokens: -5, outputTokens: 3 }, -2), true)
  const snap = ledger.snapshot('s1')
  assert.deepEqual(snap.caveman.session, {
    lastSeq: 2,
    requests: 2,
    measuredRequests: 1,
    missingUsageRequests: 1,
    inputTokens: 100,
    outputTokens: 40,
    cacheReadTokens: 25,
    cacheWriteTokens: 5,
    reasoningTokens: 10,
    proseTokens: 8,
    cavemanOverheadTokens: 19,
  })
  assert.equal(snap.caveman.allTime.requests, 3)
  assert.equal(snap.caveman.allTime.missingUsageRequests, 1)
  assert.equal(ledger.snapshot('missing').caveman.session, null)
  assert.equal(new Ledger(dir, { now: () => 5555 }).snapshot('s1').caveman.session.requests, 2)
})

test('Ledger records applied and fallback RTK attempts by filter and reason', t => {
  const dir = fixture(t)
  const ledger = new Ledger(dir, { now: () => 500 })
  ledger.recordRtk({ filter: 'git-log', applied: true, originalBytes: 1000, deliveredBytes: 200 })
  ledger.recordRtk({ filter: 'git-log', applied: false, reason: 'timeout', originalBytes: 1000, deliveredBytes: 10 })
  ledger.recordRtk({ filter: 'git-log', applied: false, reason: 'timeout', originalBytes: 200 })
  ledger.recordRtk({ filter: 'grep', applied: false, originalBytes: 10 })
  ledger.recordRtk({ filter: 'grep', applied: true, reason: 'ignored', originalBytes: 300, deliveredBytes: 500 })
  const snap = ledger.snapshot()
  assert.equal(snap.rtk.attempts, 5)
  assert.equal(snap.rtk.applied, 2)
  assert.equal(snap.rtk.fallback, 3)
  assert.equal(snap.rtk.originalBytes, 2510)
  assert.equal(snap.rtk.deliveredBytes, 1910)
  assert.equal(snap.rtk.byFilter['git-log'].applied, 1)
  assert.equal(snap.rtk.byFilter['git-log'].savedBytes, 800)
  assert.equal(snap.rtk.byFilter.grep.savedBytes, 0)
  assert.equal(snap.rtk.byFilter.grep.attempts, 2)
  assert.deepEqual(snap.rtk.reasons, { applied: 2, timeout: 2, unknown: 1 })
  const again = new Ledger(dir)
  assert.equal(again.snapshot().rtk.attempts, 5)
})

test('Ledger tolerates corrupt, missing, and old-version files and normalizes loaded values', t => {
  const dir = fixture(t)
  mkdirSync(join(dir, 'nested'), { recursive: true })
  const corrupt = new Ledger(join(dir, 'nested'), { now: () => 10 })
  assert.equal(corrupt.snapshot().rtk.attempts, 0)
  writeFileSync(corrupt.filePath, '{broken', 'utf8')
  assert.equal(new Ledger(join(dir, 'nested'), { now: () => 11 }).snapshot().rtk.attempts, 0)
  writeFileSync(corrupt.filePath, JSON.stringify({ version: 99 }), 'utf8')
  assert.equal(new Ledger(join(dir, 'nested'), { now: () => 12 }).snapshot().rtk.attempts, 0)
  writeFileSync(corrupt.filePath, JSON.stringify({
    version: 1,
    startedAt: 9,
    caveman: { sessions: { s: { lastSeq: 'bad', requests: 3, inputTokens: 7, bogus: 90 }, n: null } },
    rtk: { attempts: -2, applied: 2, fallback: 1, originalBytes: 22, deliveredBytes: 11, byFilter: { a: { savedBytes: 2 } }, reasons: { old: 1 } },
  }), 'utf8')
  const loaded = new Ledger(join(dir, 'nested'), { now: () => 13 })
  const snap = loaded.snapshot('s')
  assert.equal(snap.caveman.session.lastSeq, -1)
  assert.equal(snap.caveman.session.requests, 3)
  assert.equal(snap.caveman.session.bogus, undefined)
  assert.equal(snap.caveman.session.inputTokens, 7)
  assert.equal(loaded.snapshot('n').caveman.session.requests, 0)
  assert.equal(snap.rtk.attempts, 0)
  assert.equal(snap.rtk.applied, 2)
  assert.deepEqual(snap.rtk.byFilter, { a: { savedBytes: 2 } })
  assert.deepEqual(loaded.snapshot().rtk.reasons, { old: 1 })

  writeFileSync(corrupt.filePath, JSON.stringify({ version: 1, caveman: { sessions: [] }, rtk: null }), 'utf8')
  const sparse = new Ledger(join(dir, 'nested'), { now: () => 14 })
  assert.equal(sparse.snapshot().rtk.attempts, 0)
  assert.ok(JSON.parse(readFileSync(sparse.filePath, 'utf8')).version === 1)
})
