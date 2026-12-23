import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const VERSION = 1

export const EMPTY_LEDGER = Object.freeze({
  version: VERSION,
  startedAt: 0,
  caveman: { sessions: {} },
  rtk: {
    attempts: 0,
    applied: 0,
    fallback: 0,
    originalBytes: 0,
    deliveredBytes: 0,
    byFilter: {},
    reasons: {},
  },
})

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function finiteNonNegative(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function emptySession() {
  return {
    lastSeq: -1,
    requests: 0,
    measuredRequests: 0,
    missingUsageRequests: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    proseTokens: 0,
    cavemanOverheadTokens: 0,
  }
}

function normalizeLoaded(value, now) {
  if (typeof value !== 'object' || value === null || value.version !== VERSION) return freshLedger(now)
  const empty = freshLedger(now)
  const sessions = {}
  if (typeof value.caveman?.sessions === 'object' && value.caveman.sessions !== null) {
    for (const [id, raw] of Object.entries(value.caveman.sessions)) {
      const session = emptySession()
      session.lastSeq = Number.isFinite(raw?.lastSeq) ? raw.lastSeq : -1
      for (const key of Object.keys(session)) {
        if (key !== 'lastSeq') session[key] = finiteNonNegative(raw?.[key])
      }
      sessions[id] = session
    }
  }
  const rtk = value.rtk && typeof value.rtk === 'object' ? value.rtk : {}
  return {
    version: VERSION,
    startedAt: finiteNonNegative(value.startedAt) || now,
    caveman: { sessions },
    rtk: {
      attempts: finiteNonNegative(rtk.attempts),
      applied: finiteNonNegative(rtk.applied),
      fallback: finiteNonNegative(rtk.fallback),
      originalBytes: finiteNonNegative(rtk.originalBytes),
      deliveredBytes: finiteNonNegative(rtk.deliveredBytes),
      byFilter: typeof rtk.byFilter === 'object' && rtk.byFilter !== null ? clone(rtk.byFilter) : {},
      reasons: typeof rtk.reasons === 'object' && rtk.reasons !== null ? clone(rtk.reasons) : {},
    },
  }
}

function freshLedger(now) {
  return {
    version: VERSION,
    startedAt: now,
    caveman: { sessions: {} },
    rtk: {
      attempts: 0,
      applied: 0,
      fallback: 0,
      originalBytes: 0,
      deliveredBytes: 0,
      byFilter: {},
      reasons: {},
    },
  }
}

/**
 * Local-only accounting for the plugin's own observations. This is a derived
 * cache, not a source of session history: provider usage comes from committed
 * DSH session events and transform sizes come from the exact delivered text.
 */
export class Ledger {
  constructor(dataDir, { now = Date.now } = {}) {
    this.filePath = join(dataDir, 'ledger.json')
    this.now = now
    this.data = freshLedger(now())
    this.load()
  }

  load() {
    try {
      if (existsSync(this.filePath)) {
        this.data = normalizeLoaded(JSON.parse(readFileSync(this.filePath, 'utf8')), this.now())
      }
    } catch {
      this.data = freshLedger(this.now())
    }
    return this
  }

  save() {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const temp = `${this.filePath}.${process.pid}.tmp`
    writeFileSync(temp, JSON.stringify(this.data), 'utf8')
    renameSync(temp, this.filePath)
  }

  recordUsage(sessionId, seq, usage, overheadTokens, proseTokens = 0) {
    if (typeof sessionId !== 'string' || sessionId.length === 0 || !Number.isFinite(seq)) return false
    const sessions = this.data.caveman.sessions
    const previous = sessions[sessionId] ?? emptySession()
    if (seq <= previous.lastSeq) return false
    const next = { ...previous, lastSeq: seq, requests: previous.requests + 1 }
    next.cavemanOverheadTokens = previous.cavemanOverheadTokens + finiteNonNegative(overheadTokens)
    next.proseTokens = previous.proseTokens + finiteNonNegative(proseTokens)
    if (usage === undefined || usage === null) {
      next.missingUsageRequests = previous.missingUsageRequests + 1
    } else {
      next.measuredRequests = previous.measuredRequests + 1
      next.inputTokens = previous.inputTokens + finiteNonNegative(usage.inputTokens)
      next.outputTokens = previous.outputTokens + finiteNonNegative(usage.outputTokens)
      next.cacheReadTokens = previous.cacheReadTokens + finiteNonNegative(usage.cacheReadTokens)
      next.cacheWriteTokens = previous.cacheWriteTokens + finiteNonNegative(usage.cacheWriteTokens)
      next.reasoningTokens = previous.reasoningTokens + finiteNonNegative(usage.reasoningTokens)
    }
    sessions[sessionId] = next
    this.save()
    return true
  }

  recordRtk({ filter, applied, reason, originalBytes, deliveredBytes }) {
    const bytesBefore = Math.floor(finiteNonNegative(originalBytes))
    const bytesAfter = applied ? Math.floor(finiteNonNegative(deliveredBytes)) : bytesBefore
    const rtk = this.data.rtk
    rtk.attempts += 1
    rtk.originalBytes += bytesBefore
    rtk.deliveredBytes += bytesAfter
    const bucket = rtk.byFilter[filter] ?? { attempts: 0, applied: 0, fallback: 0, savedBytes: 0 }
    bucket.attempts += 1
    if (applied) {
      rtk.applied += 1
      bucket.applied += 1
      bucket.savedBytes += Math.max(0, bytesBefore - bytesAfter)
      rtk.reasons.applied = (rtk.reasons.applied ?? 0) + 1
    } else {
      rtk.fallback += 1
      bucket.fallback += 1
      const key = reason || 'unknown'
      rtk.reasons[key] = (rtk.reasons[key] ?? 0) + 1
    }
    rtk.byFilter[filter] = bucket
    this.save()
  }

  snapshot(sessionId) {
    const sessions = this.data.caveman.sessions
    const allTime = emptySession()
    for (const record of Object.values(sessions)) {
      for (const key of Object.keys(allTime)) {
        if (key !== 'lastSeq') allTime[key] += finiteNonNegative(record[key])
      }
    }
    const rtk = clone(this.data.rtk)
    return {
      startedAt: this.data.startedAt,
      caveman: {
        allTime,
        session: typeof sessionId === 'string' && sessions[sessionId]
          ? clone(sessions[sessionId])
          : null,
      },
      rtk,
    }
  }
}
