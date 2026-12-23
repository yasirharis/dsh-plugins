import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import React from 'react'
import TestRenderer, { act } from 'react-test-renderer'

globalThis.IS_REACT_ACT_ENVIRONMENT = true
let definition
globalThis.window = {
  __ModuleLoader__: {
    load(value) { definition = value },
  },
}
vm.runInThisContext(readFileSync(fileURLToPath(new URL('../client.js', import.meta.url)), 'utf8'), {
  filename: fileURLToPath(new URL('../client.js', import.meta.url)),
})
const plugin = definition.factory(id => {
  if (id === 'react') return React
  throw new Error(`unexpected client module: ${id}`)
})
const ui = plugin.__test
const h = React.createElement
const t = key => `t:${key}`

function stats(overrides = {}) {
  return {
    startedAt: 1700000000000,
    generatedAt: 1700000600000,
    caveman: {
      allTime: {
        requests: 4,
        inputTokens: 1200,
        outputTokens: 200,
        cacheReadTokens: 50,
        cavemanOverheadTokens: 80,
        estimatedNetSavedTokens: 35,
      },
    },
    rtk: {
      scoped: {
        attempts: 4,
        applied: 2,
        fallback: 2,
        savedBytes: 800,
        estimatedSavedTokens: 200,
      },
      gain: {
        ok: true,
        summary: { total_commands: 10, total_saved: 2000, avg_savings_pct: 50 },
      },
    },
    ...overrides,
  }
}

function subject(name = '@local/ultra-saver', kind = 'bundle') {
  return { kind, pkg: { name } }
}

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flush() {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

test('client apply registers localized Savings section against the supported slot', () => {
  let localeRegistration
  let injection
  let registration
  const effects = []
  const ctx = {
    locale: {
      bind: ns => key => `${ns}:${key}`,
      register(ns, dictionaries) {
        localeRegistration = { ns, dictionaries }
        return () => {}
      },
    },
    connection: { rpc: { call() {} } },
    slots: {
      inject(slot, callback) {
        injection = slot
        return callback()
      },
      register(options, component) {
        registration = { options, component }
        return () => {}
      },
    },
    effect(factory) {
      effects.push(factory())
    },
  }
  plugin.apply(ctx)
  assert.deepEqual(plugin.inject, ['slots', 'connection', 'locale'])
  assert.equal(localeRegistration.ns, 'ultraSaver')
  assert.equal(localeRegistration.dictionaries.en.heading, 'Savings')
  assert.equal(localeRegistration.dictionaries.zh.heading, '节省统计')
  assert.equal(injection, 'plugins.detail.section')
  assert.equal(registration.options.name, 'plugins.detail.section')
  assert.equal(registration.options.id, 'ultra-saver-savings')
  assert.equal(registration.options.order, 30)
  assert.equal(registration.options.label(), 'ultraSaver:heading')
  assert.equal(effects.length, 2)
  let renderer
  act(() => {
    renderer = TestRenderer.create(h(registration.component, { subject: subject('different-plugin') }))
  })
  assert.equal(renderer.toJSON(), null)
  renderer.unmount()
})

test('client pure helpers recognize only this plugin subject and format missing values', () => {
  assert.equal(ui.isOurSubject({ kind: 'bundle', pkg: { name: '@local/ultra-saver' } }), true)
  assert.equal(ui.isOurSubject({ kind: 'row', pkg: { name: '@local/ultra-saver' } }), true)
  assert.equal(ui.isOurSubject({ kind: 'bundle', pkg: { name: 'other' } }), false)
  assert.equal(ui.isOurSubject({ kind: 'item', pkg: { name: '@local/ultra-saver' } }), false)
  assert.equal(ui.isOurSubject(null), false)
  assert.equal(ui.isOurSubject('x'), false)
  assert.equal(ui.compact(1234.6), '1,235')
  assert.equal(ui.compact(Number.NaN), '0')
  assert.deepEqual(ui.rpcValue({ ok: true, value: 7 }), 7)
  assert.throws(() => ui.rpcValue({ ok: false, error: { message: 'bad' } }), /bad/)
  assert.throws(() => ui.rpcValue(null), /Host could not return/)
})

test('client cards render normal, negative, unavailable, and no-error RTK states', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(h('div', null,
      h(ui.CavemanCard, { caveman: stats().caveman, t }),
      h(ui.CavemanCard, {
        caveman: { allTime: { ...stats().caveman.allTime, estimatedNetSavedTokens: -10 } },
        t,
      }),
      h(ui.RtkCard, { rtk: stats().rtk, t }),
      h(ui.RtkCard, { rtk: { ...stats().rtk, gain: { ok: false, error: 'timeout' } }, t }),
      h(ui.RtkCard, { rtk: { ...stats().rtk, gain: { ok: false } }, t }),
    ))
  })
  const output = JSON.stringify(renderer.toJSON())
  assert.match(output, /t:cavemanTitle/)
  assert.match(output, /us-negative/)
  assert.match(output, /t:unavailable/)
  assert.match(output, /timeout/)
  assert.match(output, /"10"/)
  assert.match(output, /"2,000"/)
  renderer.unmount()
})

test('non-matching plugin detail subjects render nothing', () => {
  let renderer
  act(() => {
    renderer = TestRenderer.create(h(ui.UltraSaverSection, {
      subject: subject('another-plugin'), rpc: { call() {} }, t,
    }))
  })
  assert.equal(renderer.toJSON(), null)
  renderer.unmount()
})

test('Savings section loads, refreshes, and keeps both named statistics visible', async () => {
  const first = deferred()
  const second = deferred()
  let calls = 0
  const rpc = { call(path, endpoint, payload) {
    assert.equal(path, '/ultra-saver')
    assert.equal(endpoint, 'stats')
    assert.deepEqual(payload, {})
    calls += 1
    return calls === 1 ? first.promise : second.promise
  } }
  let renderer
  await act(async () => {
    renderer = TestRenderer.create(h(ui.UltraSaverSection, { subject: subject(), rpc, t }))
    await flush()
  })
  assert.equal(renderer.root.findByProps({ 'data-ultra-saver': 'loading' }).type, 'div')
  await act(async () => {
    first.resolve({ ok: true, value: stats() })
    await flush()
  })
  assert.equal(renderer.root.findByProps({ 'data-ultra-saver': 'ready' }).type, 'section')
  const json = JSON.stringify(renderer.toJSON())
  assert.match(json, /t:cavemanTitle/)
  assert.match(json, /t:rtkTitle/)
  assert.match(json, /t:estimateNote/)
  assert.match(json, /t:byteNote/)
  const buttons = renderer.root.findAllByType('button')
  assert.equal(buttons.length, 1)
  assert.equal(buttons[0].props.disabled, false)
  await act(async () => {
    buttons[0].props.onClick()
    await flush()
  })
  assert.equal(calls, 2)
  assert.match(JSON.stringify(renderer.toJSON()), /t:refreshing/)
  await act(async () => {
    second.resolve({ ok: true, value: stats() })
    await flush()
  })
  assert.match(JSON.stringify(renderer.toJSON()), /t:refresh/)
  renderer.unmount()
})

test('Savings section shows a load error, a retry action, and recovers', async () => {
  const first = deferred()
  let calls = 0
  const rpc = { call() {
    calls += 1
    if (calls === 1) return first.promise
    return Promise.resolve({ ok: true, value: stats() })
  } }
  let renderer
  await act(async () => {
    renderer = TestRenderer.create(h(ui.UltraSaverSection, { subject: subject(), rpc, t }))
    await flush()
  })
  await act(async () => {
    first.reject(new Error('host offline'))
    await flush()
  })
  assert.equal(renderer.root.findByProps({ 'data-ultra-saver': 'error' }).type, 'section')
  assert.match(JSON.stringify(renderer.toJSON()), /host offline/)
  assert.match(JSON.stringify(renderer.toJSON()), /t:error/)
  const retry = renderer.root.findAllByType('button').find(button => JSON.stringify(button.props.children) === JSON.stringify(t('retry')))
  assert.ok(retry)
  await act(async () => {
    retry.props.onClick()
    await flush()
  })
  assert.equal(calls, 2)
  assert.equal(renderer.root.findByProps({ 'data-ultra-saver': 'ready' }).type, 'section')
  renderer.unmount()
})

test('rpcValue fallback is shown when the error object has no message', async () => {
  const rpc = { call: async () => ({ ok: false }) }
  let renderer
  await act(async () => {
    renderer = TestRenderer.create(h(ui.SavingsBody, { rpc, t }))
    await flush()
  })
  assert.match(JSON.stringify(renderer.toJSON()), /Host could not return ultra-saver statistics/)
  renderer.unmount()
})

test('a rejected RPC call with no message still presents the error state and retry action', async () => {
  const rpc = { call: async () => { throw {} } }
  let renderer
  await act(async () => {
    renderer = TestRenderer.create(h(ui.SavingsBody, { rpc, t }))
    await flush()
  })
  assert.equal(renderer.root.findByProps({ 'data-ultra-saver': 'error' }).type, 'section')
  const json = JSON.stringify(renderer.toJSON())
  assert.match(json, /t:error/)
  assert.match(json, /t:retry/)
  renderer.unmount()
})
