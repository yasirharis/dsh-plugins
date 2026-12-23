# Skill manager

Session-scoped skill switches for the DeepSeek Harness Web GUI.

## Use

1. Open the right sidebar from the conversation header.
2. Choose **Skills** from the sidebar's add/guide control (or from the guide page).
3. Use a skill's switch to enable or disable it for the current session.

Changes are saved by session and apply from the next model step. A disabled skill is removed from the next model-facing skill catalog and cannot be loaded through the built-in `skill` tool or a `/skill-name` gesture. Enabling it restores access on a later step.

The **Skills** tab lists each discovered skill with its source. The count shows how many are enabled for this session. Skills marked **Manual only** are not offered to the model but can still be invoked explicitly; the switch applies to both invocation paths.

## Scope and limitations

- Disabling controls availability from now on. It does not remove instructions already loaded earlier in the conversation; those remain in the session history.
- Choices are per session. Other sessions, newly created sessions, and subagents keep their own state.
- A toggle made during a running turn applies to a following model step, not a request already in flight.
- Skill switches are user-only. No model-facing tool can change them.
- Turning this plugin off removes the sidebar tab and all overlays, restoring access to every skill in live sessions. The saved per-session choices are reapplied if it is turned back on.

## How it works

The Host opens a durable storage domain keyed by session id, then places an Agent-scoped skill provider over any disabled names. That provider shadows those names with non-invocable placeholders in the nearest skill layer; underlying skill providers and their files are untouched. The built-in skill catalog sees the changed membership and publishes its normal replacement catalog. No built-in plugin config is edited and no reload is needed.

The Host registers one owner-only Connection RPC channel, `/skill-manager`, with `state` and `toggle` operations. The tab calls it through `ctx.connection.rpc`, so the same code works over the browser's HTTP carrier and the Desktop app's private carrier.

## Privacy

All data stays on the local Host. The plugin stores only the disabled skill names for each session, not skill bodies or conversation content.
