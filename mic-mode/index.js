/**
 * Host bridge for Mic mode. The browser sends one complete recording through
 * the existing owner-authenticated Connection RPC channel, and this bridge
 * forwards it to the shipped speech-to-text service. No audio is persisted.
 */

export const name = 'mic-mode'
export const inject = ['connection', 'speechToText']

const MAX_AUDIO_BYTES = 4 * 1024 * 1024
const MAX_DURATION_SECONDS = 120
const FAILURE_CODES = new Set([
  'sign-in-required', 'api-key-invalid', 'rate-limited', 'quota-exceeded',
  'service-unavailable', 'invalid-audio', 'timeout', 'service-error',
])

function messageOf(error) {
  try {
    return error instanceof Error ? error.message : String(error)
  } catch {
    return 'unknown error'
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function reject(code, message, details = {}) {
  return { ok: false, error: { code, message, details } }
}

function validateWave(audio, maxDurationSeconds) {
  if (audio.length < 46 || audio.toString('ascii', 0, 4) !== 'RIFF'
    || audio.toString('ascii', 8, 12) !== 'WAVE' || audio.toString('ascii', 12, 16) !== 'fmt '
    || audio.readUInt32LE(16) !== 16 || audio.readUInt16LE(20) !== 1 || audio.readUInt16LE(22) !== 1
    || audio.readUInt32LE(24) !== 16000 || audio.readUInt32LE(28) !== 32000
    || audio.readUInt16LE(32) !== 2 || audio.readUInt16LE(34) !== 16
    || audio.toString('ascii', 36, 40) !== 'data' || audio.readUInt32LE(4) !== audio.length - 8
    || audio.readUInt32LE(40) !== audio.length - 44 || (audio.length - 44) % 2 !== 0) {
    throw new Error('Audio must be a canonical 16 kHz mono PCM16 WAV recording')
  }
  const seconds = (audio.length - 44) / 32000
  if (seconds > maxDurationSeconds) throw new Error(`Audio exceeds ${maxDurationSeconds} seconds`)
  return seconds
}

/** Validate one transcription request before it reaches the speech service. */
function readRequest(payload) {
  if (!isRecord(payload)) throw new Error('The request payload must be an object.')
  if (typeof payload.audioBase64 !== 'string' || payload.audioBase64.length === 0) throw new Error('Missing audioBase64.')
  if (payload.audioBase64.length > Math.ceil(MAX_AUDIO_BYTES / 3) * 4) throw new Error('Audio exceeds the configured byte limit.')
  const audio = Buffer.from(payload.audioBase64, 'base64')
  if (audio.length === 0 || audio.toString('base64') !== payload.audioBase64) throw new Error('Audio must use canonical base64 encoding.')
  if (audio.length > MAX_AUDIO_BYTES) throw new Error('Audio exceeds the configured byte limit.')
  validateWave(audio, MAX_DURATION_SECONDS)
  return {
    audio,
    ...(typeof payload.providerId === 'string' ? { providerId: payload.providerId } : {}),
    ...(typeof payload.language === 'string' ? { language: payload.language } : {}),
  }
}

export function apply(ctx) {
  const dispose = ctx.connection.rpc.handle('/mic-mode', async (endpoint, payload, signal, peer) => {
    try {
      if (peer?.principal?.kind !== 'owner') return reject('mic-mode/forbidden', 'Only the local Host owner can use Mic mode.')
      if (endpoint === 'catalog') {
        return {
          ok: true,
          value: {
            ...ctx.speechToText.snapshot(),
            maxAudioBytes: MAX_AUDIO_BYTES,
            maxDurationSeconds: MAX_DURATION_SECONDS,
          },
        }
      }
      if (endpoint === 'transcribe') {
        let request
        try {
          request = readRequest(payload)
        } catch (error) {
          return reject('speech/invalid-audio', messageOf(error), { reason: messageOf(error) })
        }
        try {
          const spec = ctx.speechToText.resolve(request)
          return { ok: true, value: await ctx.speechToText.transcribe(spec, signal) }
        } catch (error) {
          const reason = messageOf(error)
          const code = FAILURE_CODES.has(error?.code) ? error.code : undefined
          return reject('speech/transcription-failed', reason, code === undefined ? { reason } : { reason, code })
        }
      }
      return reject('mic-mode/not-found', 'Unknown Mic mode operation.')
    } catch (error) {
      ctx.logger?.warn?.(`mic-mode: ${endpoint} request failed: ${messageOf(error)}`)
      return reject('mic-mode/internal', 'The Host could not complete the Mic mode request.')
    }
  })
  ctx.effect(() => dispose, 'mic-mode: Connection RPC channel')
}
