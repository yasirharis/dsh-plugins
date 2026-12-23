/** Fixed-port browser access to the running Host's web GUI. */
import http from 'node:http'
import https from 'node:https'
import { isIP } from 'node:net'

/** Stable plugin name. */
export const name = 'web-access'
/** The browser HTTP carrier that owns the original web GUI listener. */
export const inject = ['webServer']

const DEFAULT_HOST = '127.0.0.1'
const DEFAULT_PORT = 19387
const AUTO_LOGIN_QUERY = 'dsh-web-access-attempt'
const BOUNCE_QUERY = 'dsh-web-access-bounce'
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

function bareHost(host) {
  if (host.startsWith('[') && host.endsWith(']')) return host.slice(1, -1)
  return host
}

function isLoopbackLiteral(host) {
  const bare = bareHost(host)
  return bare === '::1' || (isIP(bare) === 4 && bare.startsWith('127.'))
}

function isLoopbackAuthorityHost(host) {
  return host === 'localhost' || isLoopbackLiteral(host)
}

function isLoopbackAuthority(value) {
  if (typeof value !== 'string' || value.length === 0) return false
  if (value.startsWith('[')) {
    const end = value.indexOf(']')
    return end > 0 && isLoopbackAuthorityHost(value.slice(0, end + 1))
  }
  const host = value.split(':')[0]
  return isLoopbackAuthorityHost(host)
}

function normalizeAutoLoginHosts(value) {
  const rawHosts = value ?? []
  if (!Array.isArray(rawHosts)) {
    throw new Error(
      `web-access: "autoLoginHosts" must be an array of hostnames or host:port values, got ${JSON.stringify(value)}`,
    )
  }
  return rawHosts.map((entry) => {
    if (typeof entry !== 'string' || entry.trim() === '' || /[\/\\\s@?#]/u.test(entry)) {
      throw new Error(
        `web-access: "autoLoginHosts" entries must be hostnames or host:port values, got ${JSON.stringify(entry)}`,
      )
    }
    return entry.trim().toLowerCase()
  })
}

function resolveConfig(config) {
  const raw = config ?? {}
  const host = raw.host ?? DEFAULT_HOST
  const port = raw.port ?? DEFAULT_PORT
  const autoLogin = raw.autoLogin ?? true
  const autoLoginHosts = normalizeAutoLoginHosts(raw.autoLoginHosts)
  if (typeof host !== 'string' || !isLoopbackLiteral(host)) {
    throw new Error(
      `web-access: "host" must be a loopback IP literal such as 127.0.0.1 or ::1, got ${JSON.stringify(host)}`,
    )
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`web-access: "port" must be an integer from 1 to 65535, got ${JSON.stringify(port)}`)
  }
  if (typeof autoLogin !== 'boolean') {
    throw new Error(`web-access: "autoLogin" must be a boolean, got ${JSON.stringify(autoLogin)}`)
  }
  return { host, port, autoLogin, autoLoginHosts }
}

function isDocumentNavigation(request) {
  const site = request.headers['sec-fetch-site']
  if (site === 'cross-site') return false
  const mode = request.headers['sec-fetch-mode']
  if (mode !== undefined) return mode === 'navigate'
  const accept = request.headers.accept
  return typeof accept === 'string' && accept.includes('text/html')
}

function matchesAutoLoginHost(requestHost, allowed) {
  const full = requestHost.toLowerCase()
  const hostname = full.startsWith('[')
    ? full.slice(0, full.indexOf(']') + 1)
    : full.split(':')[0]
  return allowed.some((entry) => entry === full || entry === hostname)
}

function canAutoLogin(requestHost, settings) {
  if (typeof requestHost !== 'string' || requestHost.length === 0) return false
  if (isLoopbackAuthority(requestHost)) return true
  return matchesAutoLoginHost(requestHost, settings.autoLoginHosts)
}

function isCrossSiteDocumentNavigation(request) {
  if (request.headers['sec-fetch-site'] !== 'cross-site') return false
  const mode = request.headers['sec-fetch-mode']
  if (mode !== undefined && mode !== 'navigate') return false
  const destination = request.headers['sec-fetch-dest']
  return destination === undefined || destination === 'document'
}

function crossSiteReloadPage(target) {
  const escaped = target
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  const scriptTarget = JSON.stringify(target)
    .replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="refresh" content="0;url=${escaped}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Opening DeepSeek Harness</title>
</head>
<body>
<p><a href="${escaped}">Continue to DeepSeek Harness</a></p>
<script>location.replace(${scriptTarget})</script>
</body>
</html>`
}

/**
 * Cloudflare Access signs in on its own domain and then redirects here, so the
 * landing navigation carries Sec-Fetch-Site: cross-site and DSH's browser fence
 * refuses it. Bounce that one document navigation back as a same-origin reload.
 */
function serveCrossSiteReload(request, response, settings) {
  if (!settings.autoLogin || request.method !== 'GET') return false
  let url
  try {
    url = new URL(request.url ?? '/', 'http://dsh.invalid')
  } catch {
    return false
  }
  if (
    url.pathname !== '/'
    || url.searchParams.has('token')
    || url.searchParams.has(AUTO_LOGIN_QUERY)
    || url.searchParams.has(BOUNCE_QUERY)
    || !isCrossSiteDocumentNavigation(request)
    || !canAutoLogin(request.headers.host, settings)
  ) return false
  url.searchParams.set(BOUNCE_QUERY, '1')
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
  })
  response.end(crossSiteReloadPage(`${url.pathname}${url.search}`))
  return true
}

function stripHopByHop(headers) {
  const result = {}
  const connection = headers.connection
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue
    if (!HOP_BY_HOP.has(key)) result[key] = value
  }
  if (typeof connection === 'string') {
    for (const part of connection.split(',')) {
      const key = part.trim().toLowerCase()
      if (key) delete result[key]
    }
  }
  return result
}

function responseHeaders(headers) {
  const result = {}
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined || HOP_BY_HOP.has(key)) continue
    result[key] = value
  }
  return result
}

function rawResponseHead(response) {
  const raw = response.rawHeaders ?? []
  let head = `HTTP/1.1 ${response.statusCode ?? 502} ${response.statusMessage ?? ''}\r\n`
  for (let index = 0; index < raw.length; index += 2) {
    head += `${raw[index]}: ${raw[index + 1]}\r\n`
  }
  return `${head}\r\n`
}

/**
 * Read the Host process launch token from the Token authentication provider's
 * contributed entry URL, without retaining or logging the credential.
 */
function readLaunchToken(ctx, baseUrl) {
  const entries = []
  try {
    ctx.emit(ctx.webServer, 'webserver/entry-url', baseUrl, entries)
  } catch (error) {
    ctx.logger?.warn?.('Could not read browser entry URLs for automatic sign-in', error)
    return undefined
  }
  for (const entry of entries) {
    if (typeof entry?.url !== 'string') continue
    try {
      const url = new URL(entry.url)
      const tokens = url.searchParams.getAll('token')
      if (tokens.length === 1 && tokens[0]) return tokens[0]
    } catch {
      // Ignore entries that are not absolute URLs.
    }
  }
  return undefined
}

function listen(server, host, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening)
      reject(new Error(`web-access: cannot listen on http://${formatHost(host)}:${port}: ${error.message}`))
    }
    const onListening = () => {
      server.off('error', onError)
      resolve()
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, bareHost(host))
  })
}

function close(server, sockets) {
  return new Promise((resolve) => {
    if (!server.listening) {
      resolve()
      return
    }
    server.close(() => resolve())
    server.closeAllConnections?.()
    for (const socket of sockets) socket.destroy()
  })
}

function formatHost(host) {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host
}

/**
 * Start a loopback reverse proxy in front of the existing web GUI listener.
 * @param ctx - Host context owning the listener and its routes.
 * @param config - optional host, port, and automatic sign-in settings.
 */
export async function apply(ctx, config) {
  const settings = resolveConfig(config)
  const backend = new URL(ctx.webServer.getOrigin())
  const transport = backend.protocol === 'https:' ? https : http
  const backendHostname = bareHost(backend.hostname)
  const backendPort = backend.port
    ? Number(backend.port)
    : backend.protocol === 'https:'
      ? 443
      : 80
  const sockets = new Set()
  const baseUrl = `${backend.origin}/`
  const address = `http://${formatHost(settings.host)}:${settings.port}/`

  const server = http.createServer((request, response) => {
    if (serveCrossSiteReload(request, response, settings)) return
    const proxyRequest = transport.request({
      hostname: backendHostname,
      port: backendPort,
      method: request.method,
      path: request.url,
      headers: stripHopByHop(request.headers),
    })
    proxyRequest.on('response', (proxyResponse) => {
      let url
      let pathname = '/'
      let hasToken = false
      let hasAttempt = false
      let hasBounce = false
      try {
        url = new URL(request.url ?? '/', 'http://dsh.invalid')
        pathname = url.pathname
        hasToken = url.searchParams.has('token')
        hasAttempt = url.searchParams.has(AUTO_LOGIN_QUERY)
        hasBounce = url.searchParams.has(BOUNCE_QUERY)
      } catch {
        // Malformed request target: let the backend answer it.
      }
      if (
        settings.autoLogin
        && request.method === 'GET'
        && pathname === '/'
        && hasToken
        && hasAttempt
        && proxyResponse.statusCode !== undefined
        && proxyResponse.statusCode >= 300
        && proxyResponse.statusCode < 400
        && proxyResponse.headers.location !== undefined
      ) {
        proxyResponse.resume()
        const headers = responseHeaders(proxyResponse.headers)
        const next = new URL(request.url ?? '/', 'http://dsh.invalid')
        next.searchParams.delete('token')
        next.searchParams.set(AUTO_LOGIN_QUERY, '1')
        headers.location = `${next.pathname}${next.search}`
        response.writeHead(proxyResponse.statusCode, headers)
        response.end()
        return
      }
      if (
        settings.autoLogin
        && request.method === 'GET'
        && pathname === '/'
        && hasAttempt
        && !hasToken
        && proxyResponse.statusCode !== undefined
        && proxyResponse.statusCode >= 200
        && proxyResponse.statusCode < 300
      ) {
        proxyResponse.resume()
        const next = new URL(request.url ?? '/', 'http://dsh.invalid')
        next.searchParams.delete(AUTO_LOGIN_QUERY)
        next.searchParams.delete(BOUNCE_QUERY)
        response.writeHead(303, {
          location: `${next.pathname}${next.search}`,
          'cache-control': 'no-store',
        })
        response.end()
        return
      }
      if (
        settings.autoLogin
        && request.method === 'GET'
        && pathname === '/'
        && hasBounce
        && !hasToken
        && !hasAttempt
        && proxyResponse.statusCode !== undefined
        && proxyResponse.statusCode >= 200
        && proxyResponse.statusCode < 300
      ) {
        proxyResponse.resume()
        const next = new URL(request.url ?? '/', 'http://dsh.invalid')
        next.searchParams.delete(BOUNCE_QUERY)
        response.writeHead(303, {
          location: `${next.pathname}${next.search}`,
          'cache-control': 'no-store',
        })
        response.end()
        return
      }
      if (
        settings.autoLogin
        && request.method === 'GET'
        && pathname === '/'
        && !hasToken
        && !hasAttempt
        && proxyResponse.statusCode === 401
        && canAutoLogin(request.headers.host, settings)
        && isDocumentNavigation(request)
      ) {
        const token = readLaunchToken(ctx, baseUrl)
        if (token !== undefined) {
          proxyResponse.resume()
          const target = new URL(request.url ?? '/', 'http://dsh.invalid')
          target.searchParams.set('token', token)
          target.searchParams.set(AUTO_LOGIN_QUERY, '1')
          response.writeHead(303, {
            location: `${target.pathname}${target.search}`,
            'cache-control': 'no-store',
          })
          response.end()
          return
        }
      }
      proxyResponse.on('error', () => response.destroy())
      response.writeHead(proxyResponse.statusCode ?? 502, responseHeaders(proxyResponse.headers))
      proxyResponse.pipe(response)
      response.once('close', () => {
        if (!response.writableEnded) proxyRequest.destroy()
      })
    })
    proxyRequest.on('error', () => {
      if (response.headersSent) {
        response.destroy()
        return
      }
      response.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' })
      response.end('web-access: the web GUI listener is unavailable')
    })
    request.on('error', () => proxyRequest.destroy())
    response.on('error', () => proxyRequest.destroy())
    request.on('aborted', () => proxyRequest.destroy())
    request.pipe(proxyRequest)
  })

  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.once('close', () => sockets.delete(socket))
  })

  server.on('upgrade', (request, socket, head) => {
    let upgraded = false
    let started = false
    let proxySocket
    let proxyRequest
    socket.on('error', () => {
      socket.destroy()
      proxySocket?.destroy()
      if (!upgraded) proxyRequest?.destroy()
    })
    socket.once('close', () => {
      if (!upgraded) proxyRequest?.destroy()
    })
    proxyRequest = transport.request({
      hostname: backendHostname,
      port: backendPort,
      method: request.method,
      path: request.url,
      headers: { ...request.headers },
    })
    request.on('error', () => proxyRequest.destroy())
    proxyRequest.on('upgrade', (proxyResponse, upstream, proxyHead) => {
      upgraded = true
      started = true
      proxySocket = upstream
      if (socket.destroyed) {
        upstream.destroy()
        return
      }
      upstream.on('error', () => socket.destroy())
      socket.once('close', () => upstream.destroy())
      upstream.once('close', () => socket.destroy())
      socket.write(rawResponseHead(proxyResponse))
      if (proxyHead.length > 0) socket.write(proxyHead)
      if (head.length > 0) upstream.write(head)
      upstream.pipe(socket)
      socket.pipe(upstream)
    })
    proxyRequest.on('response', (proxyResponse) => {
      started = true
      if (socket.destroyed) {
        proxyResponse.resume()
        return
      }
      proxyResponse.on('error', () => socket.destroy())
      socket.write(rawResponseHead(proxyResponse))
      proxyResponse.pipe(socket)
    })
    proxyRequest.on('error', () => {
      if (socket.destroyed) return
      if (!started) {
        socket.write('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      }
      socket.destroy()
    })
    proxyRequest.end()
  })

  await listen(server, settings.host, settings.port)
  server.on('error', (error) => {
    ctx.logger?.warn?.('Web access listener error', error)
  })
  ctx.effect(() => () => close(server, sockets), 'web-access: browser listener')
  ctx.logger?.info?.(`web-access: browser access at ${address}`)
}
