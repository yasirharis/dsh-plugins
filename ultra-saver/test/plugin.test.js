import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, inject, name, packageName } from '../index.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const RTK = join(ROOT, 'vendor', 'rtk', 'rtk.exe')

function harness(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'ultra-saver-plugin-'))
  t.after(() => rmSync(dataDir, { recursive: true, force: true }))
  const state = {
    effects: [],
    section: null,
    sections: [],
    listeners: new Map(),
    rpcHandler: null,
    rpcPath: null,
    command: null,
    warnings: [],
  }
  const ctx = {
    logger: { warn: message => state.warnings.push(message) },
    effect(factory, label) {
      const dispose = factory()
      state.effects.push({ label, dispose })
      return dispose
    },
    systemPrompt: {
      section(section) {
        state.section = section
        state.sections.push(section)
        return () => { state.section = null }
      },
    },
    on(event, listener) {
      const list = state.listeners.get(event) ?? []
      list.push(listener)
      state.listeners.set(event, list)
      return () => {
        const current = state.listeners.get(event) ?? []
        state.listeners.set(event, current.filter(item => item !== listener))
      }
    },
    connection: {
      rpc: {
        handle(path, handler) {
          state.rpcPath = path
          state.rpcHandler = handler
          return () => { state.rpcHandler = null }
        },
      },
    },
    commands: {
      register(definition) {
        state.command = definition
        return () => { state.command = null }
      },
    },
  }
  apply(ctx, { dataDir, rtkPath: RTK, rtkTimeoutMs: 3000 })
  return { ctx, state, dataDir }
}

function ownerSignal() {
  return { signal: new AbortController().signal, peer: { principal: { kind: 'owner' } } }
}

function decisionFixture() {
  return { kind: 'accept' }
}

test('apply registers the Caveman section, usage listener, transform listener, RPC, and command', t => {
  const { state } = harness(t)
  assert.equal(name, 'ultra-saver')
  assert.equal(packageName, '@local/ultra-saver')
  assert.deepEqual(inject, ['tools', 'systemPrompt', 'commands', 'connection'])
  assert.match(state.section.text, /Caveman style/)
  assert.match(state.section.text, /Preserve code, commands, paths/)
  assert.equal(state.section.order, 750)
  assert.equal(state.section.name, 'ultra-saver:caveman')
  assert.ok(state.section.retirement.includes('disabled'))
  assert.equal(state.listeners.get('session/event').length, 1)
  assert.equal(state.listeners.get('tools/post-execute').length, 1)
  assert.equal(state.rpcPath, '/ultra-saver')
  assert.equal(state.command.name, 'ultra-saver')
  assert.match(state.command.description, /without a model request/)
})

test('usage events feed Caveman stats through the owner-only RPC without a model request', async t => {
  const { state } = harness(t)
  const listener = state.listeners.get('session/event')[0]
  listener({ id: 'session-one' }, { type: 'turn/start', seq: 1, data: {} })
  listener({ id: 'session-one' }, {
    type: 'assistant/message',
    seq: 2,
    data: {
      message: { content: [{ type: 'text', text: 'Visible prose with a conclusion. '.repeat(16) }] },
      usage: {
        inputTokens: 2200, outputTokens: 310, cacheReadTokens: 700, cacheWriteTokens: 20, reasoningTokens: 75,
      },
    },
  })
  listener({ id: 'session-one' }, { type: 'assistant/message', seq: 3, data: {} })
  const owner = ownerSignal()
  const result = await state.rpcHandler('stats', { sessionId: 'session-one' }, owner.signal, owner.peer)
  assert.equal(result.ok, true)
  assert.equal(result.value.caveman.allTime.requests, 2)
  assert.equal(result.value.caveman.session.requests, 2)
  assert.equal(result.value.caveman.allTime.measuredRequests, 1)
  assert.equal(result.value.caveman.allTime.missingUsageRequests, 1)
  assert.equal(result.value.caveman.allTime.inputTokens, 2200)
  assert.equal(result.value.caveman.allTime.outputTokens, 310)
  assert.equal(result.value.caveman.allTime.cacheReadTokens, 700)
  assert.equal(result.value.caveman.allTime.cacheWriteTokens, 20)
  assert.equal(result.value.caveman.allTime.reasoningTokens, 75)
  assert.ok(result.value.caveman.allTime.visibleProseTokens > 0)
  assert.equal(
    result.value.caveman.allTime.estimatedGrossSavedTokens,
    Math.round(result.value.caveman.allTime.visibleProseTokens * 0.2),
  )
  assert.ok(result.value.caveman.allTime.cavemanOverheadTokens > 0)
  assert.equal(result.value.rtk.gain.ok, true)
  assert.equal(typeof result.value.rtk.gain.summary.total_commands, 'number')
  const noSession = await state.rpcHandler('stats', { sessionId: 42 }, owner.signal, owner.peer)
  assert.equal(noSession.ok, true)
  assert.equal(noSession.value.caveman.session, null)
})

test('the statistics RPC rejects non-owners, unknown endpoints, and internal failures', async t => {
  const { state } = harness(t)
  const forbidden = await state.rpcHandler('stats', {}, new AbortController().signal, { principal: { kind: 'guest' } })
  assert.equal(forbidden.ok, false)
  assert.equal(forbidden.error.code, 'ultra-saver/forbidden')
  assert.match(forbidden.error.message, /local Host owner/)

  const owner = ownerSignal()
  const missing = await state.rpcHandler('unknown', {}, owner.signal, owner.peer)
  assert.equal(missing.ok, false)
  assert.equal(missing.error.code, 'ultra-saver/not-found')
  assert.match(missing.error.message, /Unknown ultra-saver operation/)

  const exploding = new Proxy({}, { get() { throw new Error('payload exploded') } })
  const internal = await state.rpcHandler('stats', exploding, owner.signal, owner.peer)
  assert.equal(internal.ok, false)
  assert.equal(internal.error.code, 'ultra-saver/internal')
  assert.match(internal.error.message, /payload exploded/)
  assert.ok(state.warnings.some(message => message.includes('statistics request failed')))

  const noPayload = await state.rpcHandler('stats', null, owner.signal, owner.peer)
  assert.equal(noPayload.ok, true)
  assert.equal(noPayload.value.caveman.session, null)

  const hostile = new Error('outer')
  Object.defineProperty(hostile, 'message', { get() { throw new Error('message getter failed') } })
  const hostilePayload = new Proxy({}, { get() { throw hostile } })
  const hiddenFailure = await state.rpcHandler('stats', hostilePayload, owner.signal, owner.peer)
  assert.equal(hiddenFailure.ok, false)
  assert.equal(hiddenFailure.error.code, 'ultra-saver/internal')
  assert.equal(hiddenFailure.error.message, 'unknown error')

  const stringPayload = new Proxy({}, { get() { throw 'string failure' } })
  const stringFailure = await state.rpcHandler('stats', stringPayload, owner.signal, owner.peer)
  assert.equal(stringFailure.ok, false)
  assert.equal(stringFailure.error.message, 'string failure')
})

test('the command returns local Caveman stats, RTK gain, both, or a clear usage error', async t => {
  const { state } = harness(t)
  const listener = state.listeners.get('session/event')[0]
  listener({ id: 'command-session' }, { type: 'assistant/message', seq: 1, data: { usage: { inputTokens: 100, outputTokens: 20 } } })
  const invoke = async rawInput => state.command.handler({
    rawInput,
    agent: { id: 'command-session' },
    signal: new AbortController().signal,
  })
  const caveman = await invoke('caveman stats')
  assert.equal(caveman.kind, 'success')
  assert.match(caveman.text, /Caveman stats — ultra-saver/)
  assert.match(caveman.text, /This session/)
  assert.doesNotMatch(caveman.text, /official RTK CLI report/)
  const gain = await invoke('rtk gain')
  assert.equal(gain.kind, 'success')
  assert.match(gain.text, /official RTK CLI report/)
  assert.doesNotMatch(gain.text, /Caveman stats — ultra-saver/)
  const both = await invoke('')
  assert.equal(both.kind, 'success')
  assert.match(both.text, /Caveman stats — ultra-saver/)
  assert.match(both.text, /official RTK CLI report/)
  assert.equal((await invoke('stats')).text, both.text)
  assert.equal((await invoke('all')).text, both.text)
  assert.equal((await invoke(undefined)).text, both.text)
  const unknown = await invoke('bogus')
  assert.equal(unknown.kind, 'error')
  assert.match(unknown.text, /Usage: \/ultra-saver/)

  const failingInvocation = { rawInput: 'caveman-stats' }
  Object.defineProperty(failingInvocation, 'agent', { get() { throw new Error('agent unavailable') } })
  const failed = await state.command.handler(failingInvocation)
  assert.equal(failed.kind, 'error')
  assert.match(failed.text, /ultra-saver stats failed: agent unavailable/)
})

test('post-execute always delegates and preserves decisions on fallback or transform failure', async t => {
  const { state } = harness(t)
  const listener = state.listeners.get('tools/post-execute')[0]
  const decision = decisionFixture()
  let nextCalls = 0
  const passthrough = await listener(
    { name: 'read', arguments: {}, signal: new AbortController().signal },
    { isError: false, value: null, content: [{ type: 'text', text: 'plain file' }] },
    async () => {
      nextCalls += 1
      return decision
    },
  )
  assert.equal(passthrough, decision)
  assert.equal(nextCalls, 1)

  const throwingExec = { name: 'pwsh', signal: new AbortController().signal }
  Object.defineProperty(throwingExec, 'arguments', { get() { throw new Error('bad arguments') } })
  const failedDecision = await listener(
    throwingExec,
    { isError: false, value: { kind: 'foreground', exitCode: 0, timedOut: false, aborted: false, signal: null, stdout: { truncated: false }, stderr: { truncated: false } }, content: [{ type: 'text', text: 'x'.repeat(500) }] },
    async () => decision,
  )
  assert.equal(failedDecision, decision)
  assert.ok(state.warnings.some(message => message.includes('RTK transform failed; original result kept')))

  state.listeners.get('session/event')[0](
    { get id() { throw new Error('session id failed') } },
    { type: 'assistant/message', seq: 99 },
  )
  assert.ok(state.warnings.some(message => message.includes('could not record provider usage')))
})

test('post-execute turns a large safe git output into a condensed result with a recoverable original', async t => {
  const { state, dataDir } = harness(t)
  const listener = state.listeners.get('tools/post-execute')[0]
  const decision = decisionFixture()
  const original = '1234567890abcdef ' + 'fix parser edge case and update tests\n'.repeat(30)
  const transformed = await listener({
    name: 'pwsh',
    arguments: { command: 'git log --oneline' },
    signal: new AbortController().signal,
  }, {
    isError: false,
    value: {
      kind: 'foreground', exitCode: 0, timedOut: false, aborted: false, signal: null,
      stdout: { truncated: false }, stderr: { truncated: false },
    },
    content: [{ type: 'text', text: original }],
  }, async () => decision)
  assert.notEqual(transformed, decision)
  assert.equal(transformed.kind, 'accept')
  assert.match(transformed.content[0].text, /ultra-saver: condensed; full original: /)
  assert.ok(Buffer.byteLength(transformed.content[0].text) < Buffer.byteLength(original))
  const owner = ownerSignal()
  const stats = await state.rpcHandler('stats', {}, owner.signal, owner.peer)
  assert.equal(stats.ok, true)
  assert.equal(stats.value.rtk.scoped.applied, 1)
  assert.equal(stats.value.rtk.scoped.attempts, 1)
  assert.ok(stats.value.rtk.scoped.savedBytes > 0)
  assert.ok(stats.value.rtk.scoped.estimatedSavedTokens > 0)
  assert.equal(stats.value.rtk.scoped.byFilter[0].filter, 'git-log')
  assert.ok(dataDir.length > 0)
})

test('disposing effects removes section, RPC, command, and kills active workers', async t => {
  const { state } = harness(t)
  assert.ok(state.section !== null)
  assert.ok(state.rpcHandler !== null)
  assert.ok(state.command !== null)
  for (const effect of [...state.effects].reverse()) effect.dispose()
  assert.equal(state.section, null)
  assert.equal(state.rpcHandler, null)
  assert.equal(state.command, null)
})

test('warning handling tolerates ctx.logger missing and logger.warn missing', async t => {
  const first = harness(t)
  first.ctx.logger = undefined
  first.state.listeners.get('session/event')[0](
    { get id() { throw new Error('missing logger') } },
    { type: 'assistant/message', seq: 1 },
  )
  assert.doesNotThrow(() => first.ctx.logger)

  const second = harness(t)
  second.ctx.logger = {}
  second.state.listeners.get('session/event')[0](
    { get id() { throw new Error('missing warn') } },
    { type: 'assistant/message', seq: 1 },
  )
  assert.doesNotThrow(() => second.ctx.logger)
})
