# Web access

Serves the running Host's web GUI at a fixed loopback address, by default
`http://127.0.0.1:19387/`, so the same workspace and sessions can be used in
an ordinary browser.

## Usage

1. Enable the **Web access** plugin in **Plugins**.
2. Open `http://127.0.0.1:19387/` in a browser on this computer.
3. Select the session you want to work in. The browser shares the Host with the
   desktop window, so session history and live activity are the same.

The endpoint listens only on loopback. A top-level browser navigation to the
default address, or to an authority listed in `autoLoginHosts`, is signed in
automatically with the Host launch token, so no password prompt appears. The
launch token is read from the Token authentication provider at sign-in time and
is never stored or logged by the plugin.

If automatic sign-in does not happen (for example, `autoLogin` is `false`, the
Token provider is unavailable, or the browser blocks its cookie), the Host's
ordinary sign-in page appears instead. Paste a login link or token if you have
one, or request pairing access and approve it from a signed-in device. The
desktop window omits the **Settings → Remote connection** panel, so in this
profile keep `autoLogin` enabled if you need browser access without a separate
login link. Automatic sign-in needs the Token authentication provider and is
intended for the plain-HTTP Host listener; for an HTTPS listener, open the Host's
HTTPS address directly.

## Configuration

The bundle's patch inserts the `web-access` row with these defaults:

| Field | Default | Meaning |
|---|---|---|
| `host` | `127.0.0.1` | Loopback IP literal to listen on; `127.x.x.x` and `::1` are accepted. `localhost` is not accepted as a bind address |
| `port` | `19387` | TCP port for the browser endpoint |
| `autoLogin` | `true` | Redirect a top-level loopback browser navigation to the launch-token sign-in when the root page would otherwise return 401 |
| `autoLoginHosts` | `[]` | Additional hostnames or `host:port` authorities that may receive the same automatic sign-in through a reverse proxy or tunnel |

The bundle's patch row replaces the whole `config`, so restate every field you
want to keep. Override it in the active profile's patch layer
(`$env:DSH_PROFILE_DIR\cordis.patch.yml` in PowerShell, here
`C:\Users\yh\.dsh\profiles\desktop\cordis.patch.yml`):

```yaml
- id: web-access
  name: '@local/web-access'
  config:
    host: 127.0.0.1
    port: 19388
    autoLogin: true
    autoLoginHosts: []
```

The URL changes when you change `host` or `port`. The plugin follows the
original web GUI listener; if the Host is stopped or the plugin is disabled, the
endpoint closes and the browser receives a connection error. A port that is
already in use fails activation with the host and port in the error.

### Access through a tunnel or reverse proxy

The listener stays on loopback. To reach it through a public hostname, that
hostname must also be accepted by DSH's Connection host fence. For example,
with Cloudflare Tunnel hostname `local.example`:

```yaml
- id: connection
  name: "@deepseek-ai/dsh-client-connection"
  config:
    trustedHosts: !!js "[...(ctx.webStartup?.trustedHosts ?? []), 'local.example']"
- id: web-access
  name: '@local/web-access'
  config:
    host: 127.0.0.1
    port: 19387
    autoLogin: true
    autoLoginHosts:
      - local.example
```

Any authority placed in `autoLoginHosts` signs every visitor in as the owner.
Only enable it when the proxy or tunnel itself enforces access control, such as
Cloudflare Access, or when the hostname is private. Without that protection,
leave `autoLoginHosts` empty and use the Host sign-in page.

## How it works

The plugin runs a loopback HTTP reverse proxy in front of `webServer.getOrigin()`.
It keeps the browser's `Host` header, forwards cookies and WebSocket upgrades
unchanged, and leaves authentication to the Host. When a top-level browser
navigation to `/` is refused by the Host, the plugin injects the process launch
token into the same-origin root request so the Token provider can issue its
ordinary signed browser cookie. A short-lived query marker allows only one
automatic sign-in attempt for a navigation: if the cookie is not retained, the
browser receives the Host's sign-in page instead of looping. Automatic sign-in
applies only when the requested authority is loopback or listed in
`autoLoginHosts`, and the request looks like a document navigation rather than a
cross-site or background request. The Host's own Host/Origin and credential
checks still run for every proxied request.

Cloudflare Access signs in on its own domain before redirecting to the
tunnel hostname, so that landing document request carries
`Sec-Fetch-Site: cross-site` and DSH refuses it with `forbidden`. For an
auto-login authority, the plugin answers that single root navigation with a
small same-origin reload page. The follow-up same-origin navigation then enters
the normal auto-login flow. A one-shot query marker prevents a reload loop;
API and WebSocket requests are never bounced. This is the only place where the
plugin adds a navigation of its own, and it applies to top-level root document
requests only.

While `autoLogin` is enabled, signing out in the browser or revoking a device
does not permanently remove access at this endpoint: the next top-level visit
is signed in again with the process launch token. To revoke browser access, set
`autoLogin` to `false` in the profile patch and reload the plugin, or disable
the plugin altogether. The Host still makes its own Host/Origin and credential
checks for every proxied request; the plugin's loopback check is only a
defense-in-depth guard for the automatic redirect.

## Limitations

- The listener itself is plain HTTP and loopback-only. Exposing it through a
  tunnel or reverse proxy is the operator's responsibility and also requires
  adding that authority to DSH's `connection.trustedHosts`.
- Automatic sign-in requires the Token authentication provider. Without it, the
  browser shows the Host's ordinary sign-in page.
- Automatic sign-in is designed for the plain-HTTP listener used by Desktop and
  `dsh web`; it is not a separate HTTPS login flow.
- An authority in `autoLoginHosts` signs every visitor in as owner. Protect that
  authority with the tunnel's own access control or keep the list empty.
- With `autoLogin` enabled, browser sign-out and device revocation do not block
  the next top-level visit at this endpoint.
- The plugin does not change the Host, its sessions, or the original web GUI.
