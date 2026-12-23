import { homedir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'

export const DEFAULT_CONFIG = Object.freeze({
  cavemanLevel: 'full',
  rtkEnabled: true,
  rtkPath: null,
  rtkTimeoutMs: 2500,
  rtkMaxInputBytes: 200_000,
  rtkMinInputBytes: 256,
  estimatedOutputReductionPercent: 20,
  dataDir: null,
})

const LEVELS = new Set(['lite', 'full', 'ultra'])

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberInRange(value, fallback, minimum, maximum) {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum
    ? value
    : fallback
}

/**
 * Resolve the plugin's user-editable configuration without making invalid
 * values fatal. Bad fields fall back to conservative defaults.
 */
export function normalizeConfig(raw = {}, pluginDir, { homeDir = homedir(), platform = process.platform } = {}) {
  if (!isRecord(raw)) raw = {}
  const home = homeDir
  const explicitDataDir = typeof raw.dataDir === 'string' && raw.dataDir.trim() !== ''
    ? raw.dataDir.trim()
    : null
  const dataDir = explicitDataDir === null
    ? join(home, '.dsh', 'ultra-saver')
    : resolve(isAbsolute(explicitDataDir) ? explicitDataDir : join(home, explicitDataDir))

  const explicitRtkPath = typeof raw.rtkPath === 'string' && raw.rtkPath.trim() !== ''
    ? raw.rtkPath.trim()
    : null
  const rtkPath = explicitRtkPath === null
    ? join(pluginDir, 'vendor', 'rtk', platform === 'win32' ? 'rtk.exe' : 'rtk')
    : resolve(isAbsolute(explicitRtkPath) ? explicitRtkPath : join(home, explicitRtkPath))

  return {
    cavemanLevel: LEVELS.has(raw.cavemanLevel) ? raw.cavemanLevel : DEFAULT_CONFIG.cavemanLevel,
    rtkEnabled: typeof raw.rtkEnabled === 'boolean' ? raw.rtkEnabled : DEFAULT_CONFIG.rtkEnabled,
    rtkPath,
    rtkTimeoutMs: Math.floor(numberInRange(raw.rtkTimeoutMs, DEFAULT_CONFIG.rtkTimeoutMs, 50, 60_000)),
    rtkMaxInputBytes: Math.floor(numberInRange(raw.rtkMaxInputBytes, DEFAULT_CONFIG.rtkMaxInputBytes, 1_024, 5_000_000)),
    rtkMinInputBytes: Math.floor(numberInRange(raw.rtkMinInputBytes, DEFAULT_CONFIG.rtkMinInputBytes, 1, 1_000_000)),
    estimatedOutputReductionPercent: numberInRange(
      raw.estimatedOutputReductionPercent,
      DEFAULT_CONFIG.estimatedOutputReductionPercent,
      0,
      100,
    ),
    dataDir,
  }
}

export function estimateTokens(text) {
  return Math.ceil(Buffer.byteLength(String(text), 'utf8') / 4)
}
