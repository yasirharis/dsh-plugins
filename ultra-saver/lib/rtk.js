import { randomUUID } from 'node:crypto'
import { spawn as nodeSpawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const RTK_FILTERS = Object.freeze([
  'cargo-test',
  'pytest',
  'go-test',
  'go-build',
  'ctest',
  'tsc',
  'vitest',
  'grep',
  'rg',
  'find',
  'fd',
  'git-log',
  'git-diff',
  'git-status',
  'log',
  'mypy',
  'ruff-check',
  'ruff-format',
  'sqlfluff-lint',
  'prettier',
  'phpunit',
  'pest',
  'paratest',
  'php-test',
  'ecs',
  'phpstan',
  'pint',
])

const SHELL_TOOLS = new Set(['bash', 'pwsh', 'shell'])
const FILTERS = new Set(RTK_FILTERS)
const UNSAFE_SHELL_CHARS = /[\r\n\0;|&<>(){}#$`]/

function normalizedExecutable(token) {
  const name = token.split(/[\\/]/).pop()
  return name.toLowerCase().replace(/\.(?:exe|cmd|bat|ps1)$/u, '')
}

/** Split only simple commands. Anything that can chain/redirect/substitute is rejected. */
export function tokenizeSimpleCommand(command) {
  if (typeof command !== 'string') return null
  const input = command.trim()
  if (input.length === 0 || input.length > 16_384) return null
  if (UNSAFE_SHELL_CHARS.test(input)) return null
  const tokens = []
  let token = ''
  let quote = null
  let quoted = false
  for (const character of input) {
    if (quote !== null) {
      if (character === quote) {
        quote = null
      } else {
        token += character
      }
      continue
    }
    if (character === '"' || character === "'") {
      quote = character
      quoted = true
    } else if (/\s/u.test(character)) {
      if (token.length > 0 || quoted) {
        tokens.push(token)
        token = ''
        quoted = false
      }
    } else {
      token += character
    }
  }
  if (quote !== null) return null
  if (token.length > 0 || quoted) tokens.push(token)
  return tokens
}

function argValue(tokens, name) {
  const index = tokens.indexOf(name)
  return index >= 0 ? tokens[index + 1] : treeNext(tokens, `${name}=`)
}

function treeNext(tokens, prefix) {
  const found = tokens.find(token => token.startsWith(prefix))
  return found === undefined ? undefined : found.slice(prefix.length)
}

/**
 * Map only simple, already-completed read/report commands to RTK's stdin
 * filters. We never rewrite or re-execute the original command.
 */
export function chooseRtkFilter(command) {
  const tokens = tokenizeSimpleCommand(command)
  if (tokens === null) return null
  const exe = normalizedExecutable(tokens[0])
  const args = tokens.slice(1)
  const first = args[0]?.toLowerCase()
  if (exe === 'git') {
    if (first === 'status') return 'git-status'
    if (first === 'diff') return 'git-diff'
    if (first === 'log') return 'git-log'
    return null
  }
  if (exe === 'grep') return 'grep'
  if (exe === 'rg') return 'rg'
  if (exe === 'find') return 'find'
  if (exe === 'fd') return 'fd'
  if (exe === 'pytest') return 'pytest'
  if (exe === 'cargo' && first === 'test') return 'cargo-test'
  if (exe === 'go' && first === 'test') return 'go-test'
  if (exe === 'go' && first === 'build') return 'go-build'
  if (exe === 'tsc') return 'tsc'
  if (exe === 'vitest') return 'vitest'
  if (exe === 'mypy') return 'mypy'
  if (exe === 'prettier') return 'prettier'
  if (exe === 'phpunit') return 'phpunit'
  if (exe === 'pest') return 'pest'
  if (exe === 'paratest') return 'paratest'
  if (exe === 'phpstan') return 'phpstan'
  if (exe === 'pint') return 'pint'
  if (exe === 'ctest') return 'ctest'
  if ((exe === 'python' || exe === 'python3' || exe === 'py') && first === '-m' && args[1]?.toLowerCase() === 'pytest') {
    return 'pytest'
  }
  if (exe === 'ruff') {
    if (first === 'format') return 'ruff-format'
    const outputFormat = argValue(args, '--output-format')
    if (first === 'check' && outputFormat === 'json') return 'ruff-check'
    return null
  }
  if (exe === 'sqlfluff' && first === 'lint' && argValue(args, '--format') === 'json') return 'sqlfluff-lint'
  if (exe === 'npx' && first === 'vitest') return 'vitest'
  if (exe === 'npx' && first === 'tsc') return 'tsc'
  if (exe === 'npx' && first === 'prettier') return 'prettier'
  return null
}

/** Conservative guard: any surviving diagnostic/error/warning text bypasses RTK. */
export function hasCriticalSignals(text) {
  const neutralized = text
    .replace(/\b0\s+(?:failed|failures?|errors?|warnings?)\b/giu, ' ')
    .replace(/\b(?:failed|failures?|errors?|warnings?)\s*[:=]\s*0\b/giu, ' ')
  return /\b(?:error|fatal|fail(?:ed|ure|ures)?|exception|panic(?:ked)?|traceback|warning|warn(?:ing)?)\b/iu.test(neutralized)
    || /\[stderr\]|\[exit code:\s*[1-9]\d*\]/iu.test(text)
}

/**
 * Return a candidate only when the call is a successful simple shell command
 * whose post-decision text is a single plain text block. Anything uncertain
 * is left exactly as received.
 */
export function prepareRtkCandidate(exec, result, decision, config) {
  if (!config.rtkEnabled) return null
  if (decision?.kind !== 'accept' || decision.value !== undefined) return null
  if (result?.isError !== false) return null
  if (!SHELL_TOOLS.has(String(exec?.name ?? '').toLowerCase())) return null
  const value = result.value
  if (typeof value !== 'object' || value === null || value.kind !== 'foreground') return null
  if (value.exitCode !== 0 || value.timedOut !== false || value.aborted !== false || value.signal !== null) return null
  if (value.stdout?.truncated === true || value.stderr?.truncated === true) return null
  const command = exec?.arguments?.command
  const filter = chooseRtkFilter(command)
  if (filter === null) return null
  const content = decision.content ?? result.content
  if (!Array.isArray(content) || content.length !== 1 || content[0]?.type !== 'text') return null
  const text = content[0].text
  if (typeof text !== 'string' || text.length === 0) return null
  const originalBytes = Buffer.byteLength(text, 'utf8')
  if (originalBytes < config.rtkMinInputBytes) return { filter, text, originalBytes, skipReason: 'too-small' }
  if (originalBytes > config.rtkMaxInputBytes) return { filter, text, originalBytes, skipReason: 'too-large' }
  if (hasCriticalSignals(text)) return { filter, text, originalBytes, skipReason: 'critical-signals' }
  return { filter, text, originalBytes, skipReason: null }
}

/**
 * Spawn a fixed binary and fixed argv with stdin only. No shell is involved,
 * no user text becomes an argument, and all active children can be killed on
 * plugin unload.
 */
export class RtkRunner {
  constructor({ executable, timeoutMs = 2500, spawnImpl = nodeSpawn, env = process.env, now = setTimeout, clear = clearTimeout }) {
    this.executable = executable
    this.timeoutMs = timeoutMs
    this.spawnImpl = spawnImpl
    this.env = env
    this.setTimeoutImpl = now
    this.clearTimeoutImpl = clear
    this.active = new Set()
  }

  run(args, { input = '', timeoutMs = this.timeoutMs, signal, maxOutputBytes = 4_000_000 } = {}) {
    if (signal?.aborted) return Promise.resolve({ ok: false, code: 'aborted', stdout: '', stderr: '' })
    if (!Array.isArray(args) || args.some(item => typeof item !== 'string')) {
      return Promise.resolve({ ok: false, code: 'bad-args', stdout: '', stderr: '' })
    }
    return new Promise(resolve => {
      let settled = false
      let child
      let timer
      let stdout = ''
      let stderr = ''
      let stdoutBytes = 0
      const finish = result => {
        settled = true
        if (timer !== undefined) this.clearTimeoutImpl(timer)
        signal?.removeEventListener('abort', onAbort)
        if (child !== undefined) this.active.delete(child)
        resolve(result)
      }
      const stop = (result, kill = true) => {
        finish(result)
        if (kill && child !== undefined) {
          try {
            child.kill()
          } catch {
            // The child already exited; finish() has already settled the call.
          }
        }
      }
      const onAbort = () => stop({ ok: false, code: 'aborted', stdout: '', stderr: '' })
      try {
        child = this.spawnImpl(this.executable, args, {
          shell: false,
          windowsHide: true,
          env: { ...this.env, DO_NOT_TRACK: '1', NO_COLOR: '1' },
          stdio: ['pipe', 'pipe', 'pipe'],
        })
      } catch {
        finish({ ok: false, code: 'spawn-error', stdout: '', stderr: '' })
        return
      }
      this.active.add(child)
      child.on('error', () => finish({ ok: false, code: 'spawn-error', stdout: '', stderr: '' }))
      child.stdin?.on('error', () => {})
      child.stdout?.on('data', chunk => {
        stdoutBytes += Buffer.byteLength(chunk)
        if (stdoutBytes > maxOutputBytes) {
          stop({ ok: false, code: 'output-too-large', stdout: '', stderr: '' })
          return
        }
        stdout += chunk.toString()
      })
      child.stderr?.on('data', chunk => { stderr += chunk.toString() })
      child.on('close', code => {
        if (!settled) finish({
          ok: code === 0 && stderr.trim() === '',
          code: code === 0 && stderr.trim() !== '' ? 'stderr' : code === 0 ? 'ok' : 'exit-nonzero',
          exitCode: code,
          stdout,
          stderr,
        })
      })
      signal?.addEventListener('abort', onAbort, { once: true })
      timer = this.setTimeoutImpl(() => stop({ ok: false, code: 'timeout', stdout: '', stderr: '' }), timeoutMs)
      try {
        child.stdin?.end(String(input))
      } catch {
        stop({ ok: false, code: 'stdin-error', stdout: '', stderr: '' })
      }
    })
  }

  async pipe(filter, input, signal) {
    if (!FILTERS.has(filter)) return { ok: false, code: 'unknown-filter', stdout: '', stderr: '' }
    return this.run(['pipe', '--filter', filter], {
      input,
      signal,
      maxOutputBytes: Math.max(65_536, Buffer.byteLength(input, 'utf8') * 2 + 65_536),
    })
  }

  async gain(signal) {
    const result = await this.run(['gain', '--format', 'json', '--text'], {
      signal,
      timeoutMs: Math.max(2_000, this.timeoutMs),
    })
    if (!result.ok) return { ok: false, error: result.code }
    try {
      const parsed = JSON.parse(result.stdout)
      if (typeof parsed !== 'object' || parsed === null || typeof parsed.summary !== 'object' || parsed.summary === null) {
        return { ok: false, error: 'bad-json' }
      }
      return {
        ok: true,
        summary: parsed.summary,
        ...(parsed.window_days !== undefined ? { windowDays: parsed.window_days } : {}),
        ...(parsed.output_accounting !== undefined ? { outputAccounting: parsed.output_accounting } : {}),
      }
    } catch {
      return { ok: false, error: 'bad-json' }
    }
  }

  dispose() {
    for (const child of [...this.active]) {
      try {
        child.kill()
      } catch {
        // Best-effort teardown only.
      }
    }
    this.active.clear()
  }
}

export class OriginalStore {
  constructor(directory, { now = Date.now, uuid = randomUUID } = {}) {
    this.directory = directory
    this.now = now
    this.uuid = uuid
  }

  save(text) {
    mkdirSync(this.directory, { recursive: true })
    const file = join(this.directory, `call-${this.now()}-${this.uuid()}.txt`)
    writeFileSync(file, text, { encoding: 'utf8', flag: 'wx' })
    return file
  }

  remove(file) {
    try {
      rmSync(file, { force: true })
    } catch {
      // A failed cleanup must not change a fail-open tool result.
    }
  }
}

export function withOriginalPointer(compressed, originalPath) {
  const body = compressed.endsWith('\n') ? compressed : `${compressed}\n`
  return `${body}\n[ultra-saver: condensed; full original: ${originalPath}]\n`
}
