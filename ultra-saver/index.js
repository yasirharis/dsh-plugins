import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cavemanSection, estimateAssistantProseTokens } from './lib/caveman.js'
import { estimateTokens, normalizeConfig } from './lib/config.js'
import { Ledger } from './lib/ledger.js'
import { buildStats, formatBoth, formatCavemanStats, formatRtkGain } from './lib/report.js'
import { OriginalStore, RtkRunner } from './lib/rtk.js'
import { transformToolResult } from './lib/tool-transform.js'

const PLUGIN_DIR = dirname(fileURLToPath(import.meta.url))
const PACKAGE_NAME = '@local/ultra-saver'

export const name = 'ultra-saver'
export const inject = ['tools', 'systemPrompt', 'commands', 'connection']

function messageOf(error) {
  try {
    return error instanceof Error ? error.message : String(error)
  } catch {
    return 'unknown error'
  }
}

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function requireOwner(peer) {
  if (peer?.principal?.kind !== 'owner') throw new RequestError(403, 'Only the local Host owner can read ultra-saver statistics.')
}

function rpcFailure(status, error) {
  const code = status === 403
    ? 'ultra-saver/forbidden'
    : status === 404
      ? 'ultra-saver/not-found'
      : 'ultra-saver/internal'
  return { ok: false, error: { code, message: messageOf(error), details: {} } }
}

async function statsFor({ ledger, config, runner, promptText, sessionId, signal }) {
  const snapshot = ledger.snapshot(sessionId)
  const officialGain = await runner.gain(signal)
  return buildStats({ snapshot, config, promptText, officialGain })
}

function parseCommand(rawInput) {
  const normalized = String(rawInput ?? '').trim().toLowerCase().replace(/\s+/gu, '-')
  if (normalized === '' || normalized === 'stats' || normalized === 'all') return 'all'
  if (normalized === 'caveman-stats') return 'caveman-stats'
  if (normalized === 'rtk-gain') return 'rtk-gain'
  return null
}

/**
 * Install both behavioral hooks and read-only visibility for ultra-saver.
 * No provider route, transport, proxy, credential, or network setting is read
 * or written here.
 */
export function apply(ctx, rawConfig = {}) {
  const config = normalizeConfig(rawConfig, PLUGIN_DIR)
  const promptText = cavemanSection(config.cavemanLevel)
  const promptTokens = estimateTokens(promptText)
  const ledger = new Ledger(config.dataDir)
  const store = new OriginalStore(join(config.dataDir, 'originals'))
  const runner = new RtkRunner({ executable: config.rtkPath, timeoutMs: config.rtkTimeoutMs })
  const warn = (message, error) => {
    ctx.logger?.warn?.(`ultra-saver: ${message}: ${messageOf(error)}`)
  }

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'ultra-saver:caveman',
    order: 750,
    text: promptText,
    retirement: 'Ultra saver is disabled; Caveman response style no longer applies.',
  }), 'ultra-saver: Caveman response style')

  ctx.on('session/event', (session, event) => {
    if (event?.type !== 'assistant/message') return
    try {
      ledger.recordUsage(
        session.id,
        event.seq,
        event.data?.usage,
        promptTokens,
        estimateAssistantProseTokens(event.data?.message),
      )
    } catch (error) {
      warn('could not record provider usage', error)
    }
  })

  ctx.on('tools/post-execute', async (exec, result, next) => {
    const decision = await next()
    try {
      return await transformToolResult({ exec, result, decision, config, runner, ledger, store })
    } catch (error) {
      warn('RTK transform failed; original result kept', error)
      return decision
    }
  })

  const rpcDispose = ctx.connection.rpc.handle('/ultra-saver', async (endpoint, payload, signal, peer) => {
    try {
      requireOwner(peer)
      if (endpoint !== 'stats') throw new RequestError(404, 'Unknown ultra-saver operation.')
      const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : undefined
      return {
        ok: true,
        value: await statsFor({ ledger, config, runner, promptText, sessionId, signal }),
      }
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500
      if (status === 500) warn('statistics request failed', error)
      return rpcFailure(status, error)
    }
  })
  ctx.effect(() => rpcDispose, 'ultra-saver: owner-only statistics RPC')

  const commandDispose = ctx.commands.register({
    name: 'ultra-saver',
    description: 'Show Caveman stats or RTK gain locally without a model request.',
    input: { hint: 'caveman-stats | rtk-gain' },
    handler: async invocation => {
      const action = parseCommand(invocation.rawInput)
      if (action === null) {
        return { kind: 'error', text: 'Usage: /ultra-saver caveman-stats | rtk-gain' }
      }
      try {
        const stats = await statsFor({
          ledger,
          config,
          runner,
          promptText,
          sessionId: invocation.agent?.id,
          signal: invocation.signal,
        })
        const text = action === 'caveman-stats'
          ? formatCavemanStats(stats)
          : action === 'rtk-gain'
            ? formatRtkGain(stats)
            : formatBoth(stats)
        return { kind: 'success', text }
      } catch (error) {
        return { kind: 'error', text: `ultra-saver stats failed: ${messageOf(error)}` }
      }
    },
  })
  ctx.effect(() => commandDispose, 'ultra-saver: read-only stats command')
  ctx.effect(() => () => runner.dispose(), 'ultra-saver: stop active RTK processes')
}

export { PACKAGE_NAME as packageName }
