import { estimateTokens } from './config.js'

const numberFormat = new Intl.NumberFormat('en-US')

function number(value) {
  return numberFormat.format(Math.round(Number.isFinite(value) ? value : 0))
}

function cavemanBlock(record, assumptions) {
  const nonReasoningOutput = Math.max(0, record.outputTokens - record.reasoningTokens)
  const estimatedGrossSavedTokens = Math.round(
    record.proseTokens * assumptions.estimatedOutputReductionPercent / 100,
  )
  return {
    ...record,
    nonReasoningOutputTokens: nonReasoningOutput,
    visibleProseTokens: record.proseTokens,
    estimatedGrossSavedTokens,
    estimatedNetSavedTokens: estimatedGrossSavedTokens - record.cavemanOverheadTokens,
  }
}

export function buildStats({ snapshot, config, promptText, officialGain, generatedAt = Date.now() }) {
  const assumptions = {
    estimatedOutputReductionPercent: config.estimatedOutputReductionPercent,
    method: 'Savings estimate: visible assistant prose tokens (fenced code and tool payloads excluded) x configured reduction percentage, minus the estimated Caveman prompt tokens recorded for each reply. Provider usage is observed; the counterfactual baseline, prompt-token estimate, and net result are estimates, not invoices.',
    promptTokenEstimator: 'UTF-8 bytes / 4',
  }
  const allTime = cavemanBlock(snapshot.caveman.allTime, assumptions)
  const session = snapshot.caveman.session === null
    ? null
    : cavemanBlock(snapshot.caveman.session, assumptions)
  const savedBytes = Math.max(0, snapshot.rtk.originalBytes - snapshot.rtk.deliveredBytes)
  const byFilter = Object.entries(snapshot.rtk.byFilter)
    .map(([filter, data]) => ({
      ...data,
      filter,
      savedBytes: Number.isFinite(data.savedBytes) ? data.savedBytes : 0,
    }))
    .sort((left, right) => right.savedBytes - left.savedBytes || left.filter.localeCompare(right.filter))
  return {
    generatedAt,
    startedAt: snapshot.startedAt,
    caveman: {
      scope: 'ultra-saver observations only',
      currentPromptTokensEstimate: estimateTokens(promptText),
      assumptions,
      allTime,
      session,
    },
    rtk: {
      scoped: {
        ...snapshot.rtk,
        savedBytes,
        estimatedSavedTokens: Math.round(savedBytes / 4),
        byFilter,
        tokenEstimator: 'UTF-8 bytes / 4',
      },
      gain: officialGain,
    },
  }
}

function cavemanLines(label, record) {
  return [
    `${label}: ${number(record.requests)} replies (${number(record.measuredRequests)} with provider usage; ${number(record.missingUsageRequests)} missing usage).`,
    `  input ${number(record.inputTokens)} | output ${number(record.outputTokens)} | cache read ${number(record.cacheReadTokens)} | cache write ${number(record.cacheWriteTokens)} | reasoning ${number(record.reasoningTokens)}.`,
    `  non-reasoning output ${number(record.nonReasoningOutputTokens)} | visible prose ${number(record.visibleProseTokens)} | est. gross saved ${number(record.estimatedGrossSavedTokens)} | prompt overhead ${number(record.cavemanOverheadTokens)} | est. net ${number(record.estimatedNetSavedTokens)}.`,
  ]
}

export function formatCavemanStats(stats) {
  const caveman = stats.caveman
  const lines = [
    'Caveman stats — ultra-saver',
    `Observed locally from DSH assistant/message usage events since ${new Date(stats.startedAt).toISOString()}.`,
  ]
  if (caveman.session !== null) lines.push(...cavemanLines('This session', caveman.session))
  lines.push(...cavemanLines('All recorded history', caveman.allTime))
  lines.push(
    `Estimate: ${caveman.assumptions.estimatedOutputReductionPercent}% fewer visible prose tokens. Prompt size: ~${number(caveman.currentPromptTokensEstimate)} tokens/reply (${caveman.assumptions.promptTokenEstimator}).`,
    'Provider usage is observed; saved tokens and net savings are estimates. Negative net means the prompt overhead exceeded estimated output saving. No USD estimate.',
  )
  return lines.join('\n')
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : 'unknown'
}

function officialGainLines(gain) {
  if (!gain || gain.ok !== true) {
    return [`Official rtk gain unavailable${gain?.error ? ` (${gain.error})` : ''}.`]
  }
  const summary = gain.summary
  return [
    'RTK gain — official RTK CLI report',
    'Scope: all local records visible to rtk gain, not only ultra-saver.',
    `Commands ${number(summary.total_commands)} | input ${number(summary.total_input)} | output ${number(summary.total_output)} | saved ${number(summary.total_saved)} tokens | average ${formatPercent(summary.avg_savings_pct)}.`,
    `Average ${number(summary.avg_time_ms)} ms/command${gain.windowDays !== undefined ? ` | window ${gain.windowDays} days` : ''}.`,
  ]
}

export function formatRtkGain(stats) {
  const scoped = stats.rtk.scoped
  const lines = [
    ...officialGainLines(stats.rtk.gain),
    'RTK — ultra-saver scoped',
    `Candidates ${number(scoped.attempts)} | applied ${number(scoped.applied)} | fallback ${number(scoped.fallback)}.`,
    `Original ${number(scoped.originalBytes)} B | delivered ${number(scoped.deliveredBytes)} B | saved ${number(scoped.savedBytes)} B (~${number(scoped.estimatedSavedTokens)} tokens; ${scoped.tokenEstimator}).`,
  ]
  if (scoped.byFilter.length > 0) {
    const filters = scoped.byFilter.slice(0, 5).map(item => `${item.filter}: ${number(item.applied)}/${number(item.attempts)} applied, ${number(item.savedBytes)} B saved`)
    lines.push(`Top filters: ${filters.join('; ')}.`)
  }
  const reasons = Object.entries(scoped.reasons).filter(([reason]) => reason !== 'applied')
  if (reasons.length > 0) {
    lines.push(`Fallbacks: ${reasons.sort(([a], [b]) => a.localeCompare(b)).map(([reason, count]) => `${reason} ${number(count)}`).join(', ')}.`)
  }
  lines.push('Delivery sizes include the saved-original pointer. Byte-to-token values are estimates.')
  return lines.join('\n')
}

export function formatBoth(stats) {
  return `${formatCavemanStats(stats)}\n\n${formatRtkGain(stats)}`
}
