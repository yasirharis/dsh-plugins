import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  OriginalStore,
  RTK_FILTERS,
  RtkRunner,
  chooseRtkFilter,
  hasCriticalSignals,
  prepareRtkCandidate,
  tokenizeSimpleCommand,
  withOriginalPointer,
} from '../lib/rtk.js'

class FakeStream extends EventEmitter {}

function fakeChild({ noStdout = false, noStderr = false, endThrows = false, killThrows = false } = {}) {
  const child = new EventEmitter()
  child.stdin = new FakeStream()
  child.stdin.input = undefined
  child.stdin.end = input => {
    if (endThrows) throw new Error('end failed')
    child.stdin.input = input
  }
  child.stdout = noStdout ? undefined : new FakeStream()
  child.stderr = noStderr ? undefined : new FakeStream()
  child.killed = 0
  child.kill = () => {
    child.killed += 1
    if (killThrows) throw new Error('kill failed')
    return true
  }
  return child
}

function runnerWithChild(child, options = {}) {
  const calls = []
  const runner = new RtkRunner({
    executable: options.executable ?? 'rtk',
    timeoutMs: options.timeoutMs ?? 2500,
    env: { PATH: 'test-path', SECRET: 'not-forwarded-internally' },
    spawnImpl: (executable, args, spawnOptions) => {
      calls.push({ executable, args, spawnOptions })
      if (child instanceof Error) throw child
      return child
    },
    ...options.runnerOptions,
  })
  return { runner, calls }
}

function successOutput(child, stdout = '', stderr = '') {
  if (stdout !== '' && child.stdout !== undefined) child.stdout.emit('data', Buffer.from(stdout))
  if (stderr !== '' && child.stderr !== undefined) child.stderr.emit('data', Buffer.from(stderr))
  child.emit('close', 0)
}

function baseCandidate(overrides = {}) {
  const exec = { name: 'pwsh', arguments: { command: 'git status' }, signal: new AbortController().signal, ...overrides.exec }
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
    content: [{ type: 'text', text: '?? one.txt\n?? two.txt\n' }],
    ...overrides.result,
  }
  const decision = overrides.decision ?? { kind: 'accept' }
  const config = {
    rtkEnabled: true,
    rtkMinInputBytes: 1,
    rtkMaxInputBytes: 200000,
    ...overrides.config,
  }
  return { exec, result, decision, config }
}

test('simple command tokenizer accepts quoted arguments and rejects shell composition', () => {
  assert.deepEqual(tokenizeSimpleCommand('  git log --format="%h %s" -n 5  '), ['git', 'log', '--format=%h %s', '-n', '5'])
  assert.deepEqual(tokenizeSimpleCommand("cmd ''"), ['cmd', ''])
  assert.deepEqual(tokenizeSimpleCommand('cmd "" arg'), ['cmd', '', 'arg'])
  assert.equal(tokenizeSimpleCommand('git log | more'), null)
  assert.equal(tokenizeSimpleCommand('git log; whoami'), null)
  assert.equal(tokenizeSimpleCommand('echo $(whoami)'), null)
  assert.equal(tokenizeSimpleCommand('echo `whoami`'), null)
  assert.equal(tokenizeSimpleCommand('echo $HOME'), null)
  assert.equal(tokenizeSimpleCommand('echo a > out'), null)
  assert.equal(tokenizeSimpleCommand('echo a &'), null)
  assert.equal(tokenizeSimpleCommand('echo #comment'), null)
  assert.equal(tokenizeSimpleCommand('echo {a,b}'), null)
  assert.equal(tokenizeSimpleCommand("git log 'unterminated"), null)
  assert.equal(tokenizeSimpleCommand(''.padEnd(16385, 'x')), null)
  assert.equal(tokenizeSimpleCommand(''), null)
  assert.equal(tokenizeSimpleCommand('   '), null)
  assert.equal(tokenizeSimpleCommand(null), null)
})

test('chooseRtkFilter maps every allowlisted simple command and rejects the rest', () => {
  const mappings = [
    ['git status', 'git-status'],
    ['"C:\\Program Files\\Git\\git.exe" log -5', 'git-log'],
    ['git diff HEAD~1', 'git-diff'],
    ['grep needle file', 'grep'],
    ['rg "needle" src', 'rg'],
    ['find . -name "*.js"', 'find'],
    ['fd needle', 'fd'],
    ['pytest -q', 'pytest'],
    ['python -m pytest', 'pytest'],
    ['python3 -m Pytest', 'pytest'],
    ['py -m pytest', 'pytest'],
    ['cargo test --all', 'cargo-test'],
    ['go test ./...', 'go-test'],
    ['go build ./...', 'go-build'],
    ['tsc --noEmit', 'tsc'],
    ['vitest run', 'vitest'],
    ['mypy src', 'mypy'],
    ['prettier --check .', 'prettier'],
    ['phpunit', 'phpunit'],
    ['pest', 'pest'],
    ['paratest', 'paratest'],
    ['phpstan analyse', 'phpstan'],
    ['pint', 'pint'],
    ['ctest', 'ctest'],
    ['ruff format --check .', 'ruff-format'],
    ['ruff check --output-format json .', 'ruff-check'],
    ['ruff check --output-format=json .', 'ruff-check'],
    ['sqlfluff lint --format json .', 'sqlfluff-lint'],
    ['sqlfluff lint --format=json .', 'sqlfluff-lint'],
    ['npx vitest', 'vitest'],
    ['npx tsc', 'tsc'],
    ['npx prettier --check .', 'prettier'],
  ]
  for (const [command, filter] of mappings) {
    assert.equal(chooseRtkFilter(command), filter, command)
    assert.ok(RTK_FILTERS.includes(filter))
  }
  for (const command of [
    'git show HEAD', 'git', 'unknown status', 'python -m unittest', 'python -m', 'go run .',
    'ruff check .', 'ruff', 'ruff debug', 'sqlfluff lint .', 'sqlfluff format .', 'npx eslint', 'npx', 'npx ruff',
    'git log | more', 123, '',
  ]) {
    assert.equal(chooseRtkFilter(command), null, String(command))
  }
  assert.equal(RTK_FILTERS.length, 27)
})

test('critical-signal guard survives error-like text but allows clean zero-failure totals', () => {
  for (const clean of [
    'ok\n10 passed\n0 failed\n', 'errors: 0', 'warnings: 0', 'failed=0', 'all good',
  ]) {
    assert.equal(hasCriticalSignals(clean), false, clean)
  }
  for (const risky of [
    'ERROR: boom', '1 failed', 'failure detail', 'panicked at x', 'Exception in thread',
    'warning: deprecated', 'Traceback (most recent call last)', 'prefix [stderr]\n',
    '[exit code: 2]', '[exit code: 1]', 'fatal: not a repo',
  ]) {
    assert.equal(hasCriticalSignals(risky), true, risky)
  }
})

test('prepareRtkCandidate accepts one safe foreground success and rejects every uncertain form', () => {
  const base = baseCandidate()
  assert.deepEqual(prepareRtkCandidate(base.exec, base.result, base.decision, base.config), {
    filter: 'git-status',
    text: '?? one.txt\n?? two.txt\n',
    originalBytes: 22,
    skipReason: null,
  })

  const small = baseCandidate()
  assert.equal(prepareRtkCandidate(small.exec, small.result, small.decision, { ...small.config, rtkMinInputBytes: 999 }).skipReason, 'too-small')
  const large = baseCandidate()
  assert.equal(prepareRtkCandidate(large.exec, large.result, large.decision, { ...large.config, rtkMaxInputBytes: 5 }).skipReason, 'too-large')
  const critical = baseCandidate({ result: { content: [{ type: 'text', text: 'ERROR: boom\n'.padEnd(300, 'x') }] } })
  assert.equal(prepareRtkCandidate(critical.exec, critical.result, critical.decision, critical.config).skipReason, 'critical-signals')

  const rejected = [
    baseCandidate({ config: { rtkEnabled: false } }),
    baseCandidate({ decision: { kind: 'block' } }),
    baseCandidate({ decision: { kind: 'accept', value: 1 } }),
    baseCandidate({ result: { isError: true } }),
    baseCandidate({ result: { isError: undefined } }),
    baseCandidate({ exec: { name: 'read' } }),
    baseCandidate({ result: { value: null } }),
    baseCandidate({ result: { value: { kind: 'background' } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, exitCode: 1 } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, exitCode: null } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, timedOut: true } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, aborted: true } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, signal: 'sigterm' } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, stdout: { truncated: true } } } }),
    baseCandidate({ result: { value: { ...baseCandidate().result.value, stderr: { truncated: true } } } }),
    baseCandidate({ exec: { arguments: { command: 'git show' } } }),
    baseCandidate({ exec: { arguments: undefined } }),
    baseCandidate({ exec: { arguments: { command: 'git log | more' } } }),
    baseCandidate({ result: { content: [{ type: 'image' }] } }),
    baseCandidate({ result: { content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] } }),
    baseCandidate({ result: { content: [{ type: 'text', text: '' }] } }),
    baseCandidate({ result: { content: [{ type: 'text', text: null }] } }),
    baseCandidate({ result: { content: null } }),
  ]
  for (const item of rejected) {
    assert.equal(prepareRtkCandidate(item.exec, item.result, item.decision, item.config), null)
  }
  const fromDecision = baseCandidate({
    decision: { kind: 'accept', content: [{ type: 'text', text: '?? from decision\n' }] },
    result: { content: [{ type: 'text', text: 'ignored\n' }] },
  })
  assert.equal(prepareRtkCandidate(fromDecision.exec, fromDecision.result, fromDecision.decision, fromDecision.config).text, '?? from decision\n')
  assert.equal(prepareRtkCandidate(null, base.result, base.decision, base.config), null)
  assert.equal(prepareRtkCandidate({ name: undefined }, base.result, base.decision, base.config), null)
})

test('RtkRunner passes fixed argv and stdin without a shell and reports successful/error exits', async () => {
  const child = fakeChild()
  const { runner, calls } = runnerWithChild(child)
  const pending = runner.run(['pipe', '--filter', 'git-log'], { input: 'abc', signal: new AbortController().signal })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].executable, 'rtk')
  assert.deepEqual(calls[0].args, ['pipe', '--filter', 'git-log'])
  assert.equal(calls[0].spawnOptions.shell, false)
  assert.equal(calls[0].spawnOptions.windowsHide, true)
  assert.equal(calls[0].spawnOptions.env.DO_NOT_TRACK, '1')
  assert.equal(calls[0].spawnOptions.env.NO_COLOR, '1')
  assert.equal(child.stdin.input, 'abc')
  successOutput(child, 'compressed')
  assert.deepEqual(await pending, { ok: true, code: 'ok', exitCode: 0, stdout: 'compressed', stderr: '' })
  child.emit('close', 0)

  const stderrChild = fakeChild()
  const stderrRunner = runnerWithChild(stderrChild).runner
  const stderrPromise = stderrRunner.run(['a'])
  successOutput(stderrChild, 'out', 'warning')
  assert.equal((await stderrPromise).code, 'stderr')
  assert.equal((await stderrPromise).ok, false)

  const failChild = fakeChild()
  const failRunner = runnerWithChild(failChild).runner
  const failPromise = failRunner.run(['a'])
  failChild.emit('close', 3)
  assert.deepEqual(await failPromise, { ok: false, code: 'exit-nonzero', exitCode: 3, stdout: '', stderr: '' })
})

test('RtkRunner fails open for aborts, bad args, spawn errors, oversized output, timeouts, and stdin errors', async () => {
  const { runner } = runnerWithChild(fakeChild())
  const aborted = new AbortController()
  aborted.abort()
  assert.equal((await runner.run(['x'], { signal: aborted.signal })).code, 'aborted')
  assert.equal((await runner.run('bad')).code, 'bad-args')
  assert.equal((await runner.run([123])).code, 'bad-args')

  const spawnThrows = runnerWithChild(new Error('no binary')).runner
  assert.equal((await spawnThrows.run(['x'])).code, 'spawn-error')
  const childError = fakeChild()
  const childErrorRunner = runnerWithChild(childError).runner
  const childErrorPromise = childErrorRunner.run(['x'])
  childError.emit('error', new Error('spawn failed'))
  assert.equal((await childErrorPromise).code, 'spawn-error')

  const largeChild = fakeChild()
  const largeRunner = runnerWithChild(largeChild).runner
  const largePromise = largeRunner.run(['x'], { maxOutputBytes: 2 })
  largeChild.stdout.emit('data', Buffer.from('1234'))
  assert.equal((await largePromise).code, 'output-too-large')
  assert.equal(largeChild.killed, 1)

  const timeoutChild = fakeChild()
  let cleared
  const timeoutRunner = runnerWithChild(timeoutChild, {
    runnerOptions: {
      now: callback => {
        queueMicrotask(callback)
        return 77
      },
      clear: handle => { cleared = handle },
    },
  }).runner
  assert.equal((await timeoutRunner.run(['x'])).code, 'timeout')
  assert.equal(cleared, 77)
  assert.equal(timeoutChild.killed, 1)

  const abortChild = fakeChild()
  const abortRunner = runnerWithChild(abortChild).runner
  const abortController = new AbortController()
  const abortPromise = abortRunner.run(['x'], { signal: abortController.signal })
  abortController.abort()
  assert.equal((await abortPromise).code, 'aborted')
  assert.equal(abortChild.killed, 1)
})

test('RtkRunner covers stdin failures, missing streams, and throw-on-kill cleanup', async () => {
  const endsThrow = fakeChild({ endThrows: true })
  const endRunner = runnerWithChild(endsThrow).runner
  assert.equal((await endRunner.run(['x'])).code, 'stdin-error')
  assert.equal(endsThrow.killed, 1)

  const noStreams = fakeChild({ noStdout: true, noStderr: true })
  const noStreamRunner = runnerWithChild(noStreams).runner
  const noStreamPromise = noStreamRunner.run(['x'])
  noStreams.emit('close', 0)
  assert.equal((await noStreamPromise).ok, true)

  const stdinError = fakeChild()
  const stdinErrorRunner = runnerWithChild(stdinError).runner
  const stdinErrorPromise = stdinErrorRunner.run(['x'])
  stdinError.stdin.emit('error', new Error('EPIPE'))
  successOutput(stdinError)
  assert.equal((await stdinErrorPromise).ok, true)

  const timeoutChild = fakeChild({ killThrows: true })
  const timeoutRunner = runnerWithChild(timeoutChild, {
    runnerOptions: {
      now: callback => {
        queueMicrotask(callback)
        return 1
      },
      clear: () => {},
    },
  }).runner
  assert.equal((await timeoutRunner.run(['x'])).code, 'timeout')
})

test('RtkRunner pipe validates filters and gain parses JSON reports or returns explicit errors', async () => {
  const { runner, calls } = runnerWithChild(fakeChild())
  const unknown = await runner.pipe('not-a-filter', 'x')
  assert.equal(unknown.code, 'unknown-filter')
  assert.equal(calls.length, 0)
  const pipePromise = runner.pipe('git-log', 'raw input')
  const pipeChild = runner.active.values().next().value
  assert.deepEqual(calls[0].args, ['pipe', '--filter', 'git-log'])
  assert.equal(pipeChild.stdin.input, 'raw input')
  successOutput(pipeChild, 'small')
  assert.equal((await pipePromise).stdout, 'small')

  const goodChild = fakeChild()
  const goodRunner = runnerWithChild(goodChild).runner
  const goodPromise = goodRunner.gain()
  const report = { summary: { total_commands: 2 }, window_days: 30, output_accounting: { recall_events: 0 } }
  successOutput(goodChild, JSON.stringify(report))
  assert.deepEqual(await goodPromise, {
    ok: true,
    summary: { total_commands: 2 },
    windowDays: 30,
    outputAccounting: { recall_events: 0 },
  })
  const basicChild = fakeChild()
  const basicPromise = runnerWithChild(basicChild).runner.gain()
  successOutput(basicChild, JSON.stringify({ summary: { total_commands: 1 } }))
  assert.deepEqual(await basicPromise, { ok: true, summary: { total_commands: 1 } })

  const badJsonChild = fakeChild()
  const badJsonPromise = runnerWithChild(badJsonChild).runner.gain()
  successOutput(badJsonChild, '{not-json')
  assert.equal((await badJsonPromise).error, 'bad-json')
  const noSummaryChild = fakeChild()
  const noSummaryPromise = runnerWithChild(noSummaryChild).runner.gain()
  successOutput(noSummaryChild, JSON.stringify({ summary: null }))
  assert.equal((await noSummaryPromise).error, 'bad-json')
  const badShapeChild = fakeChild()
  const badShapePromise = runnerWithChild(badShapeChild).runner.gain()
  successOutput(badShapeChild, 'null')
  assert.equal((await badShapePromise).error, 'bad-json')
  const failedChild = fakeChild()
  const failedPromise = runnerWithChild(failedChild).runner.gain()
  failedChild.emit('close', 2)
  assert.equal((await failedPromise).error, 'exit-nonzero')
})

test('RtkRunner.dispose kills active children even when one kill throws', async () => {
  const normal = fakeChild()
  const bad = fakeChild({ killThrows: true })
  let index = 0
  const runner = new RtkRunner({
    executable: 'rtk',
    spawnImpl: () => (index++ === 0 ? bad : normal),
  })
  void runner.run(['one'])
  void runner.run(['two'])
  assert.equal(runner.active.size, 2)
  runner.dispose()
  assert.equal(bad.killed, 1)
  assert.equal(normal.killed, 1)
  assert.equal(runner.active.size, 0)
})

test('OriginalStore writes unique originals, respects the pointer format, and removes best-effort', t => {
  const dir = mkdtempSync(join(tmpdir(), 'ultra-saver-store-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  let uuid = 0
  const store = new OriginalStore(join(dir, 'originals'), { now: () => 99, uuid: () => `id-${++uuid}` })
  const first = store.save('hello')
  const second = store.save('world')
  assert.notEqual(first, second)
  assert.equal(readFileSync(first, 'utf8'), 'hello')
  assert.match(first, /call-99-id-1\.txt$/)
  assert.equal(withOriginalPointer('short', 'C:\\tmp\\raw.txt'), 'short\n\n[ultra-saver: condensed; full original: C:\\tmp\\raw.txt]\n')
  assert.equal(withOriginalPointer('short\n', 'p'), 'short\n\n[ultra-saver: condensed; full original: p]\n')
  store.remove(first)
  assert.equal(existsSync(first), false)
  store.remove(first)
  store.remove(join(dir, 'not-there'))
  store.remove('\0')
})
