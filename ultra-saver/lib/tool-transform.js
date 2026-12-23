import { prepareRtkCandidate, withOriginalPointer } from './rtk.js'

function recordFallback(ledger, candidate, reason) {
  ledger.recordRtk({
    filter: candidate.filter,
    applied: false,
    reason,
    originalBytes: candidate.originalBytes,
    deliveredBytes: candidate.originalBytes,
  })
}

/**
 * Transform only the model-facing text of a post-tool decision. On any
 * uncertainty the original decision is returned by identity.
 */
export async function transformToolResult({ exec, result, decision, config, runner, ledger, store }) {
  const candidate = prepareRtkCandidate(exec, result, decision, config)
  if (candidate === null) return decision
  if (candidate.skipReason !== null) {
    recordFallback(ledger, candidate, candidate.skipReason)
    return decision
  }
  if (exec.signal?.aborted) {
    recordFallback(ledger, candidate, 'aborted')
    return decision
  }
  const outcome = await runner.pipe(candidate.filter, candidate.text, exec.signal)
  if (!outcome.ok) {
    recordFallback(ledger, candidate, outcome.code || 'rtk-error')
    return decision
  }
  if (outcome.stdout.length === 0 || outcome.stdout === candidate.text) {
    recordFallback(ledger, candidate, outcome.stdout.length === 0 ? 'empty' : 'unchanged')
    return decision
  }
  let originalPath
  try {
    originalPath = store.save(candidate.text)
    const delivered = withOriginalPointer(outcome.stdout, originalPath)
    const deliveredBytes = Buffer.byteLength(delivered, 'utf8')
    if (deliveredBytes >= candidate.originalBytes) {
      store.remove(originalPath)
      recordFallback(ledger, candidate, 'not-smaller')
      return decision
    }
    ledger.recordRtk({
      filter: candidate.filter,
      applied: true,
      reason: null,
      originalBytes: candidate.originalBytes,
      deliveredBytes,
    })
    return { ...decision, content: [{ type: 'text', text: delivered }] }
  } catch {
    if (originalPath !== undefined) store.remove(originalPath)
    try {
      recordFallback(ledger, candidate, 'io-error')
    } catch {
      // Accounting failure is not allowed to break a tool call.
    }
    return decision
  }
}
