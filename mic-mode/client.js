window.__ModuleLoader__.load({
  id: '@local/dsh-mic-mode',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } = React

    const NS = 'micMode'
    const MAX_LEVEL = 16

    const en = {
      hold: 'Hold to talk',
      holdShort: 'Hold',
      holdLabel: 'Hold to dictate in English or Bahasa Indonesia. Release to insert the transcript.',
      languageHint: 'English and Bahasa Indonesia are detected automatically.',
      release: 'Release',
      releaseHint: 'Release to finish',
      releaseCancel: 'Release to cancel',
      stop: 'Stop',
      stopRecording: 'Stop recording',
      starting: 'Waiting for microphone…',
      listening: 'Listening…',
      transcribing: 'Transcribing…',
      insert: 'Insert',
      dismiss: 'Dismiss',
      cancel: 'Cancel',
      permission: 'Microphone access is blocked. Allow it in your browser and try again.',
      deviceMissing: 'No microphone found.',
      busy: 'The microphone is busy. Close other apps using it and try again.',
      empty: 'No speech was recognized. Try again.',
      interrupted: 'The microphone was disconnected. Try again.',
      unavailable: 'Microphone capture is not available in this browser.',
      unsupportedSecure: 'Microphone access needs HTTPS or a localhost address.',
      notConnected: 'Speech recognition is still connecting. Try again in a moment.',
      allowPermission: 'Allow microphone access when prompted, then hold the mic again.',
      permissionReady: 'Microphone access allowed. Hold the mic to talk.',
      signIn: 'Sign in to DeepSeek or add an API key, then try again.',
      providerFailed: 'Speech recognition is not ready. Check your DeepSeek sign-in or API key.',
      tooLarge: 'The recording is too large to transcribe. Try a shorter message.',
      conflict: 'The draft changed while transcribing. Insert the transcript now or discard it.',
      failed: 'Transcription failed. Try again.',
      apiKeyInvalid: 'The DeepSeek API key was rejected. Check your DeepSeek sign-in or API key.',
      rateLimited: 'Speech recognition is rate-limited. Wait a moment and try again.',
      quotaExceeded: 'The DeepSeek speech allowance is exhausted.',
      serviceUnavailable: 'Speech recognition is unavailable right now.',
      invalidAudio: 'The recording was not accepted. Try again.',
      timeout: 'Speech recognition timed out. Try again.',
      badge: 'EN/ID auto',
    }

    const id = {
      hold: 'Tahan untuk bicara',
      holdShort: 'Tahan',
      holdLabel: 'Tahan untuk mendikte dalam bahasa Inggris atau Bahasa Indonesia. Lepaskan untuk menyisipkan transkrip.',
      languageHint: 'Bahasa Inggris dan Bahasa Indonesia dideteksi otomatis.',
      release: 'Lepaskan',
      releaseHint: 'Lepaskan untuk selesai',
      releaseCancel: 'Lepaskan untuk batal',
      stop: 'Berhenti',
      stopRecording: 'Hentikan rekaman',
      starting: 'Menunggu mikrofon…',
      listening: 'Mendengarkan…',
      transcribing: 'Mentranskripsikan…',
      insert: 'Sisipkan',
      dismiss: 'Tutup',
      cancel: 'Batal',
      permission: 'Akses mikrofon diblokir. Izinkan di browser lalu coba lagi.',
      deviceMissing: 'Mikrofon tidak ditemukan.',
      busy: 'Mikrofon sedang dipakai. Tutup aplikasi lain yang memakainya lalu coba lagi.',
      empty: 'Tidak ada ucapan yang dikenali. Coba lagi.',
      interrupted: 'Mikrofon terputus. Coba lagi.',
      unavailable: 'Perekaman mikrofon tidak tersedia di browser ini.',
      unsupportedSecure: 'Akses mikrofon membutuhkan HTTPS atau alamat localhost.',
      notConnected: 'Pengenalan suara masih tersambung. Coba lagi sebentar lagi.',
      allowPermission: 'Izinkan akses mikrofon saat diminta, lalu tahan mikrofon lagi.',
      permissionReady: 'Akses mikrofon diizinkan. Tahan mikrofon untuk berbicara.',
      signIn: 'Masuk ke DeepSeek atau tambahkan kunci API, lalu coba lagi.',
      providerFailed: 'Pengenalan suara belum siap. Periksa login DeepSeek atau kunci API Anda.',
      tooLarge: 'Rekaman terlalu besar untuk ditranskripsikan. Coba pesan yang lebih pendek.',
      conflict: 'Draf berubah saat mentranskripsikan. Sisipkan transkrip sekarang atau buang.',
      failed: 'Transkripsi gagal. Coba lagi.',
      apiKeyInvalid: 'Kunci API DeepSeek ditolak. Periksa login DeepSeek atau kunci API Anda.',
      rateLimited: 'Pengenalan suara dibatasi. Tunggu sebentar lalu coba lagi.',
      quotaExceeded: 'Kuota pengenalan suara DeepSeek sudah habis.',
      serviceUnavailable: 'Pengenalan suara sedang tidak tersedia.',
      invalidAudio: 'Rekaman tidak diterima. Coba lagi.',
      timeout: 'Pengenalan suara melewati batas waktu. Coba lagi.',
      badge: 'EN/ID otomatis',
    }

    const zh = {
      hold: '按住说话',
      holdShort: '按住',
      holdLabel: '按住用英语或印度尼西亚语口述。松开后将转写内容插入草稿。',
      languageHint: '会自动检测英语和印度尼西亚语。',
      release: '松开',
      releaseHint: '松开以完成',
      releaseCancel: '松开以取消',
      stop: '停止',
      stopRecording: '停止录音',
      starting: '正在等待麦克风…',
      listening: '正在聆听…',
      transcribing: '正在转写…',
      insert: '插入',
      dismiss: '关闭',
      cancel: '取消',
      permission: '麦克风访问被阻止。请在浏览器中允许访问后重试。',
      deviceMissing: '未找到麦克风。',
      busy: '麦克风正被占用。请关闭使用它的其他应用后重试。',
      empty: '未识别到语音。请重试。',
      interrupted: '麦克风已断开。请重试。',
      unavailable: '此浏览器无法使用麦克风录音。',
      unsupportedSecure: '麦克风访问需要 HTTPS 或 localhost 地址。',
      notConnected: '语音识别仍在连接。请稍后重试。',
      allowPermission: '出现提示时允许使用麦克风，然后再次按住麦克风。',
      permissionReady: '已允许使用麦克风。按住麦克风即可说话。',
      signIn: '请登录 DeepSeek 或添加 API 密钥，然后重试。',
      providerFailed: '语音识别尚未就绪。请检查 DeepSeek 登录或 API 密钥。',
      tooLarge: '录音太大，无法转写。请缩短语音。',
      conflict: '转写期间草稿已更改。请立即插入或丢弃转写内容。',
      failed: '转写失败。请重试。',
      apiKeyInvalid: 'DeepSeek API 密钥被拒绝。请检查 DeepSeek 登录或 API 密钥。',
      rateLimited: '语音识别受到速率限制。请稍后重试。',
      quotaExceeded: 'DeepSeek 语音额度已用完。',
      serviceUnavailable: '语音识别当前不可用。',
      invalidAudio: '录音未被接受。请重试。',
      timeout: '语音识别超时。请重试。',
      badge: 'EN/ID 自动',
    }

    const CSS = `
.mm-root { display: flex; align-items: center; justify-content: flex-end; gap: 8px; width: 100%; min-width: 0; min-height: 28px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.2; }
.mm-button { display: inline-flex; order: 2; align-items: center; gap: 6px; flex: none; height: 28px; padding: 0 9px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; -webkit-touch-callout: none; }
.mm-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover-solid); color: var(--dsw-alias-label-primary); }
.mm-button:focus-visible, .mm-action:focus-visible, .mm-icon:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.mm-button:disabled { opacity: 0.5; cursor: default; }
.mm-button[data-recording="true"] { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); color: var(--dsw-alias-state-error-primary); }
.mm-button svg { flex: none; }
.mm-button-label { white-space: nowrap; }
.mm-label-short { display: none; }
.mm-badge { padding-left: 6px; border-left: 0.5px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 11px; letter-spacing: 0.02em; white-space: nowrap; }
.mm-status { display: flex; flex: 1; order: 1; align-items: center; gap: 7px; min-width: 0; }
.mm-text { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mm-timer { flex: none; font-variant-numeric: tabular-nums; }
.mm-hint { flex: none; color: var(--dsw-alias-label-tertiary); }
.mm-spinner { flex: none; width: 12px; height: 12px; border: 1.5px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; animation: mm-spin 0.8s linear infinite; }
.mm-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-state-error-primary); animation: mm-pulse 1s ease-in-out infinite; }
.mm-bars { display: flex; flex: none; align-items: center; gap: 2px; height: 20px; }
.mm-bars span { display: block; width: 2px; min-height: 4px; border-radius: 2px; background: var(--dsw-alias-state-error-primary); transition: height 80ms linear; }
.mm-action { flex: none; padding: 4px 6px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; font-weight: 500; cursor: pointer; }
.mm-action:hover { background: var(--dsw-alias-interactive-bg-hover-solid); }
.mm-icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.mm-icon:hover { background: var(--dsw-alias-interactive-bg-hover-solid); color: var(--dsw-alias-label-primary); }
.mm-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.mm-root[data-mm-phase="feedback"] .mm-status { flex-wrap: wrap; align-items: flex-start; row-gap: 3px; }
.mm-root[data-mm-phase="feedback"] .mm-text { flex: 1 1 160px; white-space: normal; overflow: hidden; text-overflow: clip; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
@keyframes mm-spin { to { transform: rotate(360deg); } }
@keyframes mm-pulse { 50% { opacity: 0.35; } }
@media (max-width: 560px) {
  .mm-root { gap: 6px; }
  .mm-status { gap: 4px; }
  .mm-bars { display: none; }
  .mm-label-long, .mm-hint { display: none; }
  .mm-label-short { display: inline; }
}
@media (prefers-reduced-motion: reduce) {
  .mm-spinner, .mm-dot { animation: none; }
  .mm-bars span { transition: none; }
}
`

    function createStore(initial) {
      let value = initial
      const listeners = new Set()
      return {
        getSnapshot: () => value,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        set(next) {
          value = next
          for (const listener of [...listeners]) listener()
        },
      }
    }

    class RecordingError extends Error {
      constructor(kind) {
        super(kind)
        this.name = 'RecordingError'
        this.kind = kind
      }
    }

    function encodeWave(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2)
      const view = new DataView(bytes.buffer)
      const text = (at, value) => {
        for (let i = 0; i < value.length; i++) bytes[at + i] = value.charCodeAt(i)
      }
      text(0, 'RIFF')
      view.setUint32(4, bytes.length - 8, true)
      text(8, 'WAVE')
      text(12, 'fmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, 16000, true)
      view.setUint32(28, 32000, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, samples.length * 2, true)
      for (let i = 0; i < samples.length; i++) {
        const sample = Math.max(-1, Math.min(1, samples[i]))
        view.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
      }
      return bytes
    }

    function audioBase64(bytes) {
      let text = ''
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
      return btoa(text)
    }

    class Recording {
      constructor(onDispose) {
        this.onDispose = onDispose
        this.stream = undefined
        this.recorder = undefined
        this.context = undefined
        this.analyser = undefined
        this.samples = new Float32Array(256)
        this.chunks = []
        this.lifetime = new AbortController()
        this.disposal = undefined
      }

      async preview(onError) {
        const devices = navigator.mediaDevices
        if (!devices) throw new RecordingError('unavailable')
        let stream
        try {
          stream = await devices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
            video: false,
          })
        } catch (error) {
          if (error instanceof DOMException) {
            if (error.name === 'NotAllowedError') throw new RecordingError('permission')
            if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') throw new RecordingError('deviceMissing')
            if (error.name === 'NotReadableError') throw new RecordingError('busy')
          }
          throw error
        }
        if (this.lifetime.signal.aborted) {
          stream.getTracks().forEach((track) => { track.stop() })
          throw new RecordingError('cancelled')
        }
        this.stream = stream
        try {
          this.context = new AudioContext()
          this.analyser = this.context.createAnalyser()
          this.analyser.fftSize = this.samples.length
          this.context.createMediaStreamSource(stream).connect(this.analyser)
          for (const track of stream.getTracks()) {
            track.addEventListener('ended', () => { this.interrupted(onError) }, { signal: this.lifetime.signal })
          }
        } catch (error) {
          await this.dispose()
          throw error
        }
      }

      async start(onError) {
        if (typeof MediaRecorder === 'undefined') throw new RecordingError('unavailable')
        await this.preview(onError)
        if (this.lifetime.signal.aborted) throw new RecordingError('cancelled')
        try {
          this.recorder = new MediaRecorder(this.stream)
          this.recorder.ondataavailable = (event) => {
            if (!this.lifetime.signal.aborted && event.data.size > 0) this.chunks.push(event.data)
          }
          this.recorder.onerror = () => { this.interrupted(onError) }
          this.recorder.start()
        } catch (error) {
          await this.dispose()
          throw error
        }
      }

      interrupted(onError) {
        if (this.lifetime.signal.aborted) return
        void this.dispose().catch(() => undefined)
        try { onError?.(new RecordingError('interrupted')) } catch (error) { console.error('Mic mode recording error handler failed', error) }
      }

      amplitude() {
        if (!this.analyser) return 0
        this.analyser.getFloatTimeDomainData(this.samples)
        let sum = 0
        for (const sample of this.samples) sum += sample * sample
        return Math.sqrt(sum / this.samples.length)
      }

      async stop(maxDurationSeconds) {
        const recorder = this.recorder
        const context = this.context
        if (!recorder || !context || recorder.state !== 'recording') {
          await this.dispose()
          throw new RecordingError('empty')
        }
        try {
          await new Promise((resolve, reject) => {
            recorder.onstop = () => { resolve() }
            recorder.onerror = () => { reject(new RecordingError('empty')) }
            recorder.stop()
          })
          this.stream?.getTracks().forEach((track) => { track.stop() })
          this.lifetime.signal.throwIfAborted()
          const blob = new Blob(this.chunks, { type: recorder.mimeType })
          if (blob.size === 0) throw new RecordingError('empty')
          const decoded = await context.decodeAudioData(await blob.arrayBuffer())
          this.lifetime.signal.throwIfAborted()
          const offline = new OfflineAudioContext(
            1,
            Math.max(1, Math.floor(Math.min(decoded.duration, maxDurationSeconds) * 16000)),
            16000,
          )
          const source = offline.createBufferSource()
          source.buffer = decoded
          source.connect(offline.destination)
          source.start()
          const resampled = await offline.startRendering()
          this.lifetime.signal.throwIfAborted()
          return encodeWave(resampled.getChannelData(0))
        } finally {
          await this.dispose()
        }
      }

      dispose() {
        if (!this.disposal) {
          let resolve
          let reject
          this.disposal = new Promise((ok, fail) => { resolve = ok; reject = fail })
          void this.release().then(resolve, reject)
        }
        return this.disposal
      }

      async release() {
        this.lifetime.abort(new RecordingError('cancelled'))
        if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop()
        this.stream?.getTracks().forEach((track) => { track.stop() })
        this.stream = undefined
        const context = this.context
        this.context = undefined
        this.analyser = undefined
        this.chunks = []
        try {
          if (context && context.state !== 'closed') await context.close()
        } finally {
          this.onDispose()
        }
      }
    }

    function MicIcon() {
      return h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      },
      h('rect', { x: 9, y: 3, width: 6, height: 11, rx: 3 }),
      h('path', { d: 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7' }))
    }

    function CloseIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', 'aria-hidden': true,
      }, h('path', { d: 'M6 6l12 12M18 6 6 18' }))
    }

    function readinessMessage(readiness, t) {
      if (!readiness.connected || !readiness.catalog) return t('notConnected')
      const catalog = readiness.catalog
      const provider = catalog.providers.find((item) => item.id === catalog.selection.providerId)
      if (!provider) return t('providerFailed')
      if (provider.preparation.phase === 'unavailable') return t('signIn')
      if (provider.preparation.phase === 'ready' || provider.preparation.phase === 'standby' || provider.preparation.phase === 'waking') return null
      if (provider.preparation.phase === 'checking') return t('notConnected')
      return t('providerFailed')
    }

    function captureErrorText(error, t) {
      if (error instanceof RecordingError) {
        if (error.kind === 'permission') return t('permission')
        if (error.kind === 'deviceMissing') return t('deviceMissing')
        if (error.kind === 'busy') return t('busy')
        if (error.kind === 'empty') return t('empty')
        if (error.kind === 'interrupted') return t('interrupted')
        if (error.kind === 'unavailable') return t('unavailable')
      }
      if (error instanceof DOMException) {
        if (error.name === 'NotAllowedError') return t('permission')
        if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return t('deviceMissing')
        if (error.name === 'NotReadableError') return t('busy')
      }
      return t('unavailable')
    }

    function remoteErrorText(error, t) {
      const code = error?.code === 'speech/transcription-failed' ? error?.details?.code
        : error?.code === 'speech/invalid-audio' ? 'invalid-audio' : undefined
      if (code === 'sign-in-required') return t('signIn')
      if (code === 'api-key-invalid') return t('apiKeyInvalid')
      if (code === 'rate-limited') return t('rateLimited')
      if (code === 'quota-exceeded') return t('quotaExceeded')
      if (code === 'service-unavailable' || code === 'service-error') return t('serviceUnavailable')
      if (code === 'invalid-audio') return t('invalidAudio')
      if (code === 'timeout') return t('timeout')
      return t('failed')
    }

    function formatElapsed(seconds) {
      const whole = Math.max(0, Math.floor(seconds))
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
    }

    function messageOf(error) {
      try { return error instanceof Error ? error.message : String(error) } catch (_error) { return 'unknown error' }
    }

    async function microphonePermission() {
      try {
        if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return 'granted'
        const status = await navigator.permissions.query({ name: 'microphone' })
        return status.state
      } catch (_error) {
        return 'granted'
      }
    }

    function focusComposerEnd() {
      const input = document.querySelector('[data-composer-input="true"]')
      if (!input) return
      input.focus({ preventScroll: true })
      const selection = window.getSelection()
      if (!selection) return
      const range = document.createRange()
      range.selectNodeContents(input)
      range.collapse(false)
      selection.removeAllRanges()
      selection.addRange(range)
    }

    function MicMode({
      sessionId, inputActions, locked, onActiveChange, createRecording, transcribe, getCatalog,
      useSpeechReadiness, t,
    }) {
      const readiness = useSpeechReadiness((value) => value)
      const hintId = `mm-language-hint-${useId().replace(/:/g, '')}`
      const [state, setState] = useState({ phase: 'idle', message: '', pending: '' })
      const [elapsed, setElapsed] = useState(0)
      const [level, setLevel] = useState(0)
      const activeRef = useRef(undefined)
      const generationRef = useRef(0)
      const holdRef = useRef(false)
      const holdModeRef = useRef(undefined)
      const pointerRef = useRef(undefined)
      const permissionSetupRef = useRef(false)
      const suppressClickRef = useRef(false)
      const stateRef = useRef(state)
      const readinessRef = useRef(readiness)
      const lockedRef = useRef(locked)
      const sessionRef = useRef(sessionId)
      const actionsRef = useRef(inputActions)
      const createRecordingRef = useRef(createRecording)
      const transcribeRef = useRef(transcribe)
      const getCatalogRef = useRef(getCatalog)
      stateRef.current = state
      readinessRef.current = readiness
      lockedRef.current = locked
      actionsRef.current = inputActions
      createRecordingRef.current = createRecording
      transcribeRef.current = transcribe
      getCatalogRef.current = getCatalog

      const showFeedback = useCallback((message, pending = '') => {
        setState({ phase: 'feedback', message, pending })
        setElapsed(0)
        setLevel(0)
      }, [])

      const setIdle = useCallback(() => {
        setState({ phase: 'idle', message: '', pending: '' })
        setElapsed(0)
        setLevel(0)
      }, [])

      const dropActive = useCallback(() => {
        const active = activeRef.current
        activeRef.current = undefined
        if (!active) return
        if (active.timer) clearTimeout(active.timer)
        if (active.ticker) clearInterval(active.ticker)
        active.abort.abort()
        void active.capture.dispose().catch(() => undefined)
      }, [])

      const cancel = useCallback(() => {
        generationRef.current += 1
        holdRef.current = false
        holdModeRef.current = undefined
        pointerRef.current = undefined
        dropActive()
        setIdle()
      }, [dropActive, setIdle])

      const finishActive = useCallback(async (active, run) => {
        if (!active || active.phase !== 'recording') return
        active.phase = 'transcribing'
        holdRef.current = false
        holdModeRef.current = undefined
        if (active.timer) clearTimeout(active.timer)
        if (active.ticker) clearInterval(active.ticker)
        setState({ phase: 'transcribing', message: '', pending: '' })
        setElapsed(0)
        setLevel(0)
        try {
          const audio = await active.capture.stop(active.maxDurationSeconds)
          if (run !== generationRef.current || activeRef.current !== active) return
          if (audio.byteLength > active.maxAudioBytes) {
            activeRef.current = undefined
            showFeedback(t('tooLarge'))
            return
          }
          const result = await transcribeRef.current({
            audioBase64: audioBase64(audio),
            providerId: active.selection.providerId,
            language: active.selection.language,
          }, active.abort.signal)
          if (run !== generationRef.current || activeRef.current !== active) return
          if (!result.ok) {
            activeRef.current = undefined
            showFeedback(remoteErrorText(result.error, t))
            return
          }
          const text = result.value.text.trim()
          if (!text) {
            activeRef.current = undefined
            showFeedback(t('empty'))
            return
          }
          if (!actionsRef.current.insertText(text, active.span)) {
            activeRef.current = undefined
            showFeedback(t('conflict'), text)
            return
          }
          activeRef.current = undefined
          setIdle()
          if (active.mode !== 'pointer' && document.activeElement?.classList.contains('mm-button')) focusComposerEnd()
        } catch (error) {
          if (run !== generationRef.current) return
          activeRef.current = undefined
          if (active.abort.signal.aborted) {
            setIdle()
            return
          }
          showFeedback(captureErrorText(error, t))
        } finally {
          if (activeRef.current === active) activeRef.current = undefined
        }
      }, [setIdle, showFeedback, t])

      const failActive = useCallback((active, run, error) => {
        if (run !== generationRef.current || activeRef.current !== active) return
        generationRef.current += 1
        activeRef.current = undefined
        holdRef.current = false
        holdModeRef.current = undefined
        pointerRef.current = undefined
        if (active.timer) clearTimeout(active.timer)
        if (active.ticker) clearInterval(active.ticker)
        active.abort.abort()
        void active.capture.dispose().catch(() => undefined)
        if (error?.kind === 'cancelled') setIdle()
        else showFeedback(captureErrorText(error, t))
      }, [setIdle, showFeedback, t])

      const startHold = useCallback(async (mode) => {
        if (activeRef.current) {
          holdRef.current = false
          holdModeRef.current = undefined
          return
        }
        if (permissionSetupRef.current) {
          holdRef.current = false
          holdModeRef.current = undefined
          return
        }
        if (stateRef.current.pending) {
          holdRef.current = false
          holdModeRef.current = undefined
          showFeedback(t('conflict'), stateRef.current.pending)
          return
        }
        if (lockedRef.current) {
          holdRef.current = false
          holdModeRef.current = undefined
          return
        }
        if (!window.isSecureContext) {
          holdRef.current = false
          holdModeRef.current = undefined
          showFeedback(t('unsupportedSecure'))
          return
        }
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          holdRef.current = false
          holdModeRef.current = undefined
          showFeedback(t('unavailable'))
          return
        }
        const snapshot = readinessRef.current
        let readySnapshot = snapshot
        let notReady = readinessMessage(readySnapshot, t)
        if (notReady !== null) {
          const probeRun = ++generationRef.current
          let result
          try {
            result = await getCatalogRef.current()
          } catch (error) {
            result = { ok: false, error: { code: 'mic-mode/rpc-failed', message: messageOf(error) } }
          }
          if (probeRun !== generationRef.current || !holdRef.current) return
          if (!result || result.ok !== true) {
            holdRef.current = false
            holdModeRef.current = undefined
            showFeedback(t('notConnected'))
            return
          }
          readySnapshot = { catalog: result.value, connected: true, error: null }
          notReady = readinessMessage(readySnapshot, t)
          if (notReady !== null) {
            holdRef.current = false
            holdModeRef.current = undefined
            showFeedback(notReady)
            return
          }
        }
        const permission = await microphonePermission()
        if (permission === 'prompt') {
          holdRef.current = false
          holdModeRef.current = undefined
          permissionSetupRef.current = true
          const setupRun = generationRef.current
          showFeedback(t('allowPermission'))
          try {
            const probe = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true },
              video: false,
            })
            probe.getTracks().forEach((track) => { track.stop() })
            if (setupRun === generationRef.current) showFeedback(t('permissionReady'))
          } catch (error) {
            if (setupRun === generationRef.current) showFeedback(captureErrorText(error, t))
          } finally {
            permissionSetupRef.current = false
          }
          return
        }
        if (!holdRef.current) return
        if (permission === 'denied') {
          holdRef.current = false
          holdModeRef.current = undefined
          showFeedback(t('permission'))
          return
        }
        const catalog = readySnapshot.catalog
        const run = ++generationRef.current
        const active = {
          capture: createRecordingRef.current(),
          abort: new AbortController(),
          span: actionsRef.current.captureInsertion(),
          selection: catalog.selection,
          maxDurationSeconds: catalog.maxDurationSeconds,
          maxAudioBytes: catalog.maxAudioBytes,
          phase: 'requesting',
          mode,
        }
        activeRef.current = active
        setState({ phase: 'requesting', message: '', pending: '' })
        setElapsed(0)
        setLevel(0)
        try {
          await active.capture.start((error) => { failActive(active, run, error) })
          if (run !== generationRef.current || activeRef.current !== active) return
          if (!holdRef.current) {
            generationRef.current += 1
            activeRef.current = undefined
            active.abort.abort()
            void active.capture.dispose().catch(() => undefined)
            setIdle()
            return
          }
          active.phase = 'recording'
          setState({ phase: 'recording', message: '', pending: '' })
          const startedAt = performance.now()
          active.timer = setTimeout(() => {
            if (run === generationRef.current) void finishActive(active, run)
          }, active.maxDurationSeconds * 1000)
          active.ticker = setInterval(() => {
            if (active.phase !== 'recording') return
            setElapsed(Math.min(active.maxDurationSeconds, (performance.now() - startedAt) / 1000))
            setLevel(active.capture.amplitude())
          }, 100)
        } catch (error) {
          if (run !== generationRef.current) return
          activeRef.current = undefined
          active.abort.abort()
          holdRef.current = false
          holdModeRef.current = undefined
          pointerRef.current = undefined
          void active.capture.dispose().catch(() => undefined)
          if (error instanceof RecordingError && error.kind === 'cancelled') setIdle()
          else showFeedback(captureErrorText(error, t))
        }
      }, [failActive, finishActive, setIdle, showFeedback, t])

      const beginHold = useCallback((mode, pointerId) => {
        const phase = stateRef.current.phase
        if (holdRef.current || pointerRef.current !== undefined) return false
        if (phase === 'requesting' || phase === 'recording' || phase === 'transcribing') return false
        holdRef.current = true
        holdModeRef.current = mode
        if (mode === 'pointer') pointerRef.current = pointerId
        void startHold(mode)
        return true
      }, [startHold])

      const endHold = useCallback((mode) => {
        if (holdModeRef.current !== mode) return
        holdModeRef.current = undefined
        holdRef.current = false
        const active = activeRef.current
        if (!active) return
        if (active.phase === 'recording') void finishActive(active, generationRef.current)
        else if (active.phase === 'requesting') cancel()
      }, [cancel, finishActive])

      const onPointerDown = useCallback((event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        if (pointerRef.current !== undefined || holdRef.current) return
        event.preventDefault()
        const accepted = beginHold('pointer', event.pointerId)
        if (!accepted) return
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch (_error) { /* pointer capture is optional */ }
      }, [beginHold])

      const onPointerUp = useCallback((event) => {
        if (pointerRef.current !== event.pointerId) return
        pointerRef.current = undefined
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (_error) { /* already released */ }
        endHold('pointer')
      }, [endHold])

      const onPointerCancel = useCallback((event) => {
        if (pointerRef.current !== event.pointerId) return
        pointerRef.current = undefined
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch (_error) { /* already released */ }
        if (holdModeRef.current === 'pointer') cancel()
      }, [cancel])

      const onKeyDown = useCallback((event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        event.preventDefault()
        suppressClickRef.current = true
        if (event.repeat) return
        beginHold('keyboard')
      }, [beginHold])

      const onKeyUp = useCallback((event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        event.preventDefault()
        if (holdModeRef.current === 'keyboard') endHold('keyboard')
        setTimeout(() => { suppressClickRef.current = false }, 0)
      }, [endHold])

      const onClick = useCallback((event) => {
        if (event.detail !== 0) return
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          return
        }
        const active = activeRef.current
        if (active) {
          if (holdModeRef.current === 'toggle') endHold('toggle')
          return
        }
        beginHold('toggle')
      }, [beginHold, endHold])

      const insertPending = useCallback(() => {
        const pending = stateRef.current.pending
        if (!pending) return
        if (actionsRef.current.insertText(pending, actionsRef.current.captureInsertion())) {
          setIdle()
          focusComposerEnd()
        }
      }, [setIdle])

      useLayoutEffect(() => {
        const active = state.phase !== 'idle'
        onActiveChange(active)
        return () => { onActiveChange(false) }
      }, [state.phase !== 'idle', onActiveChange])

      useEffect(() => {
        if (sessionRef.current !== sessionId) {
          sessionRef.current = sessionId
          cancel()
        }
        const onBlur = () => {
          if (activeRef.current?.phase === 'recording') cancel()
        }
        const onVisibility = () => {
          const active = activeRef.current
          if (document.hidden && active && active.phase !== 'transcribing') cancel()
        }
        const onEscape = (event) => {
          if (event.key !== 'Escape' || !activeRef.current) return
          event.preventDefault()
          cancel()
        }
        window.addEventListener('blur', onBlur)
        document.addEventListener('visibilitychange', onVisibility)
        document.addEventListener('keydown', onEscape)
        return () => {
          window.removeEventListener('blur', onBlur)
          document.removeEventListener('visibilitychange', onVisibility)
          document.removeEventListener('keydown', onEscape)
          generationRef.current += 1
          holdRef.current = false
          holdModeRef.current = undefined
          pointerRef.current = undefined
          dropActive()
        }
      }, [sessionId, cancel, dropActive])

      const phase = state.phase
      const expansion = phase !== 'idle'
      const toggleMode = holdModeRef.current === 'toggle'
      const activeHint = phase === 'recording' ? (toggleMode ? t('stopRecording') : t('releaseHint')) : phase === 'transcribing' ? t('transcribing') : t('holdLabel')
      const buttonTitle = phase === 'requesting' && toggleMode ? t('cancel') : activeHint
      const describedBy = phase === 'idle' || phase === 'feedback' ? hintId : undefined
      const announcement = phase === 'feedback' ? state.message
        : phase === 'recording' ? t('listening')
          : phase === 'transcribing' ? t('transcribing')
            : phase === 'requesting' ? t('starting') : ''
      const meter = Math.max(0, Math.min(1, level * 4))
      const bars = [0.55, 1, 0.75, 0.9, 0.5].map((factor, index) => {
        const height = Math.round(4 + MAX_LEVEL * Math.min(1, meter * factor))
        return h('span', { key: index, style: { height: `${height}px` } })
      })

      return h(React.Fragment, null,
        h('style', { key: 'mic-mode-style' }, CSS),
        h('div', { className: 'mm-root', 'data-mm-phase': phase },
          h('button', {
            type: 'button',
            className: 'mm-button',
            'data-recording': phase === 'recording' ? 'true' : 'false',
            disabled: locked,
            'aria-label': buttonTitle,
            'aria-describedby': describedBy,
            title: buttonTitle,
            onPointerDown,
            onPointerUp,
            onPointerCancel,
            onLostPointerCapture: (event) => {
              if (pointerRef.current === event.pointerId) cancel()
            },
            onKeyDown,
            onKeyUp,
            onClick,
            onContextMenu: (event) => { event.preventDefault() },
          },
          h(MicIcon),
          (phase === 'idle' || phase === 'feedback') && h('span', {
            key: 'hold-long', className: 'mm-button-label mm-label-long',
          }, t('hold')),
          (phase === 'idle' || phase === 'feedback') && h('span', {
            key: 'hold-short', className: 'mm-button-label mm-label-short',
          }, t('holdShort')),
          phase === 'recording' && h('span', {
            key: 'active-label', className: 'mm-button-label',
          }, toggleMode ? t('stop') : t('release')),
          h('span', { key: 'badge', className: 'mm-badge', 'aria-hidden': true }, t('badge'))),
          h('span', { id: hintId, className: 'mm-sr' }, t('languageHint')),
          h('span', { className: 'mm-sr', role: 'status', 'aria-live': 'polite' }, announcement),
          expansion && h('div', { className: 'mm-status' },
            (phase === 'requesting' || phase === 'transcribing') && h('span', { className: 'mm-spinner', 'aria-hidden': true }),
            phase === 'recording' && h('span', { className: 'mm-dot', 'aria-hidden': true }),
            phase === 'recording' && h('span', { className: 'mm-timer' }, formatElapsed(elapsed)),
            phase === 'recording' && h('span', { className: 'mm-bars', 'aria-hidden': true }, bars),
            h('span', {
              className: 'mm-text',
              title: phase === 'feedback' ? state.message : undefined,
            },
            phase === 'requesting' ? t('starting')
              : phase === 'recording' ? t('listening')
                : phase === 'transcribing' ? t('transcribing')
                  : state.message),
            phase === 'recording' && h('span', { className: 'mm-hint' }, toggleMode ? t('stopRecording') : t('releaseHint')),
            phase === 'feedback' && state.pending && h('button', {
              type: 'button', className: 'mm-action', onClick: insertPending,
            }, t('insert')),
            (phase === 'requesting' || phase === 'recording' || phase === 'transcribing') && h('button', {
              type: 'button', className: 'mm-icon', 'aria-label': t('cancel'), title: t('cancel'), onClick: cancel,
            }, h(CloseIcon)),
            phase === 'feedback' && h('button', {
              type: 'button', className: 'mm-icon', 'aria-label': t('dismiss'), title: t('dismiss'), onClick: cancel,
            }, h(CloseIcon)))))
    }

    function registerUi(ctx) {
      const readiness = createStore({ catalog: null, connected: false, error: null })
      ctx.effect(() => ctx.locale.register(NS, { en, zh, id }), 'mic-mode: dictionaries')
      const call = (endpoint, payload, signal) => ctx.connection.rpc.call('/mic-mode', endpoint, payload, signal)
      const getCatalog = async () => {
        try {
          const result = await call('catalog', {}, undefined)
          if (result && result.ok === true) return { ok: true, value: result.value }
          return { ok: false, error: result?.error ?? { code: 'mic-mode/rpc-failed', message: 'Invalid catalog response.' } }
        } catch (error) {
          return { ok: false, error: { code: 'mic-mode/rpc-failed', message: messageOf(error) } }
        }
      }
      let disposed = false
      const refresh = async () => {
        const result = await getCatalog()
        if (disposed) return
        if (result.ok === true) readiness.set({ catalog: result.value, connected: true, error: null })
        else readiness.set({ ...readiness.getSnapshot(), connected: false, error: result.error?.message ?? null })
      }
      void refresh()
      const timer = setInterval(() => { void refresh() }, 5000)
      const onFocus = () => { void refresh() }
      window.addEventListener('focus', onFocus)
      ctx.effect(() => () => {
        disposed = true
        clearInterval(timer)
        window.removeEventListener('focus', onFocus)
      }, 'mic-mode: speech readiness')

      const recordings = new Set()
      ctx.effect(() => async () => {
        await Promise.all([...recordings].map((recording) => recording.dispose().catch(() => undefined)))
      }, 'mic-mode: recordings')

      const actions = {
        createRecording: () => {
          const recording = new Recording(() => { recordings.delete(recording) })
          recordings.add(recording)
          return recording
        },
        getCatalog: async () => await getCatalog(),
        transcribe: async (request, signal) => {
          try {
            const result = await call('transcribe', request, signal)
            if (result && result.ok === true) return { ok: true, value: result.value }
            return { ok: false, error: result?.error ?? { code: 'mic-mode/rpc-failed', message: 'Invalid transcription response.' } }
          } catch (error) {
            return { ok: false, error: { code: signal?.aborted ? 'mic-mode/aborted' : 'mic-mode/rpc-failed', message: messageOf(error) } }
          }
        },
        hooks: { speechReadiness: readiness },
      }
      ctx.slots.inject('conversation.input.activity', () => ctx.slots.register({
        name: 'conversation.input.activity',
        locale: NS,
        inject: () => actions,
      }, MicMode))
    }

    async function apply(ctx) {
      const ui = ctx.inject(['connection', 'slots', 'locale'], (scope) => { registerUi(scope) })
      await ui
      return async () => { await ui.dispose() }
    }

    return {
      inject: ['connection', 'slots', 'locale'],
      apply,
    }
  },
})
