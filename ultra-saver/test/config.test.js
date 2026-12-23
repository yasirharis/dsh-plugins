import test from 'node:test'
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { cavemanSection, estimateAssistantProseTokens } from '../lib/caveman.js'
import { estimateTokens, normalizeConfig } from '../lib/config.js'

test('normalizeConfig supplies conservative defaults', () => {
  const config = normalizeConfig(null, '/plugin', { homeDir: '/home/test', platform: 'win32' })
  assert.equal(config.cavemanLevel, 'full')
  assert.equal(config.rtkEnabled, true)
  assert.equal(config.rtkPath, join('/plugin', 'vendor', 'rtk', 'rtk.exe'))
  assert.equal(config.rtkTimeoutMs, 2500)
  assert.equal(config.rtkMaxInputBytes, 200000)
  assert.equal(config.rtkMinInputBytes, 256)
  assert.equal(config.estimatedOutputReductionPercent, 20)
  assert.equal(config.dataDir, join('/home/test', '.dsh', 'ultra-saver'))
})

test('normalizeConfig accepts valid overrides and resolves relative paths', () => {
  const config = normalizeConfig({
    cavemanLevel: 'ultra',
    rtkEnabled: false,
    rtkPath: 'bin/rtk',
    rtkTimeoutMs: 1000,
    rtkMaxInputBytes: 4096,
    rtkMinInputBytes: 10,
    estimatedOutputReductionPercent: 0,
    dataDir: 'custom-data',
  }, '/plugin', { homeDir: '/home/test', platform: 'linux' })
  assert.deepEqual(config, {
    cavemanLevel: 'ultra',
    rtkEnabled: false,
    rtkPath: resolve(join('/home/test', 'bin', 'rtk')),
    rtkTimeoutMs: 1000,
    rtkMaxInputBytes: 4096,
    rtkMinInputBytes: 10,
    estimatedOutputReductionPercent: 0,
    dataDir: resolve(join('/home/test', 'custom-data')),
  })
  assert.equal(normalizeConfig({ rtkPath: '/opt/rtk', dataDir: '/var/saver' }, '/plugin', {
    homeDir: '/home/test', platform: 'linux',
  }).rtkPath, resolve('/opt/rtk'))
  assert.equal(normalizeConfig({ rtkPath: '/opt/rtk', dataDir: '/var/saver' }, '/plugin', {
    homeDir: '/home/test', platform: 'win32',
  }).dataDir, resolve('/var/saver'))
  assert.equal(normalizeConfig({}, '/plugin', { homeDir: '/home/test', platform: 'linux' }).rtkPath, join('/plugin', 'vendor', 'rtk', 'rtk'))
  assert.equal(normalizeConfig({ rtkPath: '  ', dataDir: '  ' }, '/plugin', {
    homeDir: '/home/test', platform: 'linux',
  }).rtkPath, join('/plugin', 'vendor', 'rtk', 'rtk'))
})

test('normalizeConfig falls back field by field for invalid values and clamps ranges', () => {
  assert.equal(normalizeConfig({ cavemanLevel: 'mega' }, '/plugin', { homeDir: '/h', platform: 'linux' }).cavemanLevel, 'full')
  assert.equal(normalizeConfig({ rtkEnabled: 'no' }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkEnabled, true)
  assert.equal(normalizeConfig({ rtkTimeoutMs: 49 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkTimeoutMs, 2500)
  assert.equal(normalizeConfig({ rtkTimeoutMs: 60001 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkTimeoutMs, 2500)
  assert.equal(normalizeConfig({ rtkTimeoutMs: 50.9 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkTimeoutMs, 50)
  assert.equal(normalizeConfig({ rtkTimeoutMs: 60000 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkTimeoutMs, 60000)
  assert.equal(normalizeConfig({ rtkMaxInputBytes: 1023 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMaxInputBytes, 200000)
  assert.equal(normalizeConfig({ rtkMaxInputBytes: 5_000_001 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMaxInputBytes, 200000)
  assert.equal(normalizeConfig({ rtkMaxInputBytes: 1024.7 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMaxInputBytes, 1024)
  assert.equal(normalizeConfig({ rtkMaxInputBytes: 5_000_000 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMaxInputBytes, 5_000_000)
  assert.equal(normalizeConfig({ rtkMinInputBytes: 0 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMinInputBytes, 256)
  assert.equal(normalizeConfig({ rtkMinInputBytes: 1_000_001 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMinInputBytes, 256)
  assert.equal(normalizeConfig({ rtkMinInputBytes: 1000000 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMinInputBytes, 1000000)
  assert.equal(normalizeConfig({ rtkMinInputBytes: 1000000.8 }, '/plugin', { homeDir: '/h', platform: 'linux' }).rtkMinInputBytes, 256)
  assert.equal(normalizeConfig({ estimatedOutputReductionPercent: -1 }, '/plugin', { homeDir: '/h', platform: 'linux' }).estimatedOutputReductionPercent, 20)
  assert.equal(normalizeConfig({ estimatedOutputReductionPercent: 101 }, '/plugin', { homeDir: '/h', platform: 'linux' }).estimatedOutputReductionPercent, 20)
  assert.equal(normalizeConfig({ estimatedOutputReductionPercent: 12.5 }, '/plugin', { homeDir: '/h', platform: 'linux' }).estimatedOutputReductionPercent, 12.5)
  assert.equal(normalizeConfig({ estimatedOutputReductionPercent: Number.NaN }, '/plugin', { homeDir: '/h', platform: 'linux' }).estimatedOutputReductionPercent, 20)
  assert.equal(normalizeConfig({ cavemanLevel: 'lite' }, '/plugin', { homeDir: '/h', platform: 'linux' }).cavemanLevel, 'lite')
})

test('estimateTokens uses UTF-8 bytes and rounds up', () => {
  assert.equal(estimateTokens(''), 0)
  assert.equal(estimateTokens('a'), 1)
  assert.equal(estimateTokens('abcd'), 1)
  assert.equal(estimateTokens('abcde'), 2)
  assert.equal(estimateTokens('漢'), 1)
  assert.equal(estimateTokens('漢漢'), 2)
  assert.equal(estimateTokens(123), 1)
})

test('cavemanSection exposes all three levels and defaults unknown levels to full', () => {
  for (const level of ['lite', 'full', 'ultra']) {
    assert.match(cavemanSection(level), /Caveman style/)
  }
  assert.match(cavemanSection('lite'), /connected grammar/)
  assert.match(cavemanSection('full'), /Fragments are fine/)
  assert.match(cavemanSection('ultra'), /Compress harder/)
  assert.match(cavemanSection('not-a-level'), /Fragments are fine/)
})

test('prose estimator excludes fenced code, tool blocks, and malformed content', () => {
  assert.equal(estimateAssistantProseTokens(null), 0)
  assert.equal(estimateAssistantProseTokens({}), 0)
  assert.equal(estimateAssistantProseTokens({ content: 'not-an-array' }), 0)
  const message = { content: [
    { type: 'text', text: 'Answer first. ' },
    { type: 'text', text: '```js\nconst value = 123\n```\nPlain conclusion.' },
    { type: 'tool-call', id: 'x' },
    { type: 'text', text: 99 },
    null,
  ] }
  const visible = estimateAssistantProseTokens(message)
  assert.ok(visible > 0)
  assert.equal(visible, Math.ceil(Buffer.byteLength('Answer first. \n \nPlain conclusion.\n', 'utf8') / 4))
})
