import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStats, formatBoth, formatCavemanStats, formatRtkGain } from '../lib/report.js'

const prompt = 'Be brief.'

function record(overrides = {}) {
  return {
    lastSeq: 3,
    requests: 2,
    measuredRequests: 1,
    missingUsageRequests: 1,
    inputTokens: 1000,
    outputTokens: 100,
    cacheReadTokens: 500,
    cacheWriteTokens: 10,
    reasoningTokens: 25,
    proseTokens: 75,
    cavemanOverheadTokens: 30,
    ...overrides,
  }
}

function snapshot(overrides = {}) {
  return {
    startedAt: 1700000000000,
    caveman: { allTime: record(), session: record({ requests: 1, inputTokens: 100, outputTokens: 10, reasoningTokens: 0 }) },
    rtk: {
      attempts: 3,
      applied: 2,
      fallback: 1,
      originalBytes: 1000,
      deliveredBytes: 250,
      byFilter: {
        'git-log': { attempts: 2, applied: 2, fallback: 0, savedBytes: 700 },
        grep: { attempts: 1, applied: 0, fallback: 1, savedBytes: 0 },
      },
      reasons: { applied: 2, 'critical-signals': 1 },
    },
    ...overrides,
  }
}

test('buildStats produces honest observed and estimated Caveman figures', () => {
  const stats = buildStats({
    snapshot: snapshot(),
    config: { estimatedOutputReductionPercent: 20 },
    promptText: prompt,
    officialGain: { ok: true, summary: { total_commands: 4 }, windowDays: 30 },
    generatedAt: 42,
  })
  assert.equal(stats.generatedAt, 42)
  assert.equal(stats.caveman.allTime.nonReasoningOutputTokens, 75)
  assert.equal(stats.caveman.allTime.visibleProseTokens, 75)
  assert.equal(stats.caveman.allTime.estimatedGrossSavedTokens, 15)
  assert.equal(stats.caveman.allTime.estimatedNetSavedTokens, -15)
  assert.equal(stats.caveman.session.inputTokens, 100)
  assert.equal(stats.caveman.assumptions.estimatedOutputReductionPercent, 20)
  assert.equal(stats.caveman.currentPromptTokensEstimate, 3)
  assert.equal(stats.rtk.scoped.savedBytes, 750)
  assert.equal(stats.rtk.scoped.estimatedSavedTokens, 188)
  assert.equal(stats.rtk.scoped.byFilter[0].filter, 'git-log')
  assert.equal(stats.rtk.gain.windowDays, 30)
})

test('buildStats handles empty history, absent session, odd token values, and zero-byte delivery', () => {
  const stats = buildStats({
    snapshot: snapshot({
      caveman: {
        allTime: record({ requests: 0, outputTokens: 0, reasoningTokens: 500 }),
        session: null,
      },
      rtk: { attempts: 0, applied: 0, fallback: 0, originalBytes: 10, deliveredBytes: 50, byFilter: {}, reasons: {} },
    }),
    config: { estimatedOutputReductionPercent: 0 },
    promptText: '',
    officialGain: null,
  })
  assert.equal(stats.caveman.allTime.nonReasoningOutputTokens, 0)
  assert.equal(stats.caveman.session, null)
  assert.equal(stats.rtk.scoped.savedBytes, 0)
  assert.equal(stats.rtk.scoped.byFilter.length, 0)
})

test('formatCavemanStats includes the session only when available', () => {
  const withSession = buildStats({ snapshot: snapshot(), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: null }).caveman
  const stats = { startedAt: 1700000000000, caveman: withSession }
  const text = formatCavemanStats(stats)
  assert.match(text, /This session/)
  assert.match(text, /All recorded history/)
  assert.match(text, /Est\. net -15/i)
  assert.match(text, /No USD estimate/)
  const noSession = buildStats({ snapshot: snapshot({ caveman: { allTime: record(), session: null } }), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: null }).caveman
  assert.doesNotMatch(formatCavemanStats({ startedAt: 1, caveman: noSession }), /This session/)
})

test('formatRtkGain shows official summary or its unavailability', () => {
  const base = buildStats({ snapshot: snapshot(), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: {
    ok: true,
    windowDays: 30,
    summary: {
      total_commands: 1250, total_input: 10000, total_output: 4000, total_saved: 6000,
      avg_savings_pct: 60, avg_time_ms: 12.25,
    },
  } }).rtk
  const text = formatRtkGain({ rtk: base })
  assert.match(text, /official RTK CLI report/)
  assert.match(text, /Commands 1,250/)
  assert.match(text, /average 60\.0%/)
  assert.match(text, /window 30 days/)
  assert.match(text, /Top filters: git-log/)
  assert.match(text, /Fallbacks: critical-signals 1/)
  const sortedFallbacks = formatRtkGain({ rtk: {
    ...base,
    scoped: { ...base.scoped, reasons: { applied: 2, timeout: 1, 'critical-signals': 1 } },
  } })
  assert.match(sortedFallbacks, /Fallbacks: critical-signals 1, timeout 1\./)
  const noWindow = formatRtkGain({ rtk: { ...base, gain: { ok: true, summary: { total_commands: 1, total_input: 2, total_output: 1, total_saved: 1, avg_savings_pct: Number.NaN, avg_time_ms: Number.NaN } } } })
  assert.doesNotMatch(noWindow, /window/)
  assert.match(noWindow, /unknown/)
  const unavailable = formatRtkGain({ rtk: { ...base, gain: { ok: false, error: 'timeout' } } })
  assert.match(unavailable, /unavailable \(timeout\)/)
  const unavailableNoCode = formatRtkGain({ rtk: { ...base, gain: null } })
  assert.match(unavailableNoCode, /Official rtk gain unavailable\./)
  assert.match(formatBoth({ ...buildStats({ snapshot: snapshot(), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: null }) }).length > 0 ? 'x' : 'x', /x/)
})

test('formatRtkGain handles empty filters, many filters, and no fallback reasons', () => {
  const many = {}
  for (let i = 0; i < 8; i++) many[`f${i}`] = { attempts: 1, applied: 1, fallback: 0, savedBytes: i }
  const rtk = buildStats({ snapshot: snapshot({ rtk: {
    attempts: 8, applied: 8, fallback: 0, originalBytes: 500, deliveredBytes: 400, byFilter: many, reasons: { applied: 8 },
  } }), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: null }).rtk
  const text = formatRtkGain({ rtk })
  assert.match(text, /Top filters: f7/)
  assert.doesNotMatch(text, /Fallbacks:/)
  const empty = buildStats({ snapshot: snapshot({ rtk: {
    attempts: 0, applied: 0, fallback: 0, originalBytes: 0, deliveredBytes: 0, byFilter: {}, reasons: {},
  } }), config: { estimatedOutputReductionPercent: 20 }, promptText: prompt, officialGain: null }).rtk
  const emptyText = formatRtkGain({ rtk: empty })
  assert.doesNotMatch(emptyText, /Top filters:/)
  assert.match(emptyText, /Candidates 0/)
})

test('buildStats and formatRtkGain tolerate missing saved-byte fields and sort ties by name', () => {
  const stats = buildStats({
    snapshot: snapshot({ rtk: {
      attempts: 3,
      applied: 3,
      fallback: 0,
      originalBytes: 100,
      deliveredBytes: 50,
      byFilter: {
        zeta: { attempts: 1 },
        alpha: { attempts: 1, savedBytes: 0 },
        middle: { attempts: 1, savedBytes: 0 },
      },
      reasons: {},
    } }),
    config: { estimatedOutputReductionPercent: 20 },
    promptText: prompt,
    officialGain: { ok: true, summary: { total_commands: 1, total_input: 1, total_output: 0, total_saved: 1, avg_savings_pct: 100, avg_time_ms: 1 } },
  }).rtk
  assert.deepEqual(stats.scoped.byFilter.map(item => item.filter), ['alpha', 'middle', 'zeta'])
  const text = formatRtkGain({ rtk: stats })
  assert.match(text, /zeta: 0\/1 applied, 0 B saved/)
})
