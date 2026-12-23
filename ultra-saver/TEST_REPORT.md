# Ultra saver test report

Date: 2026-12-23 (Asia/Bangkok)

Environment:

- DeepSeek Harness `0.3.0-rc.5`, profile `desktop`
- Windows desktop Web GUI
- Node.js `v22.23.5`
- Vendored RTK `1.4.0`, Windows binary SHA-256 `170aa3d740ebeea2ab33828be5ea5afd5fc7b953a47d58d53e196bb8411042ab`
- Upstream Caveman skill at commit `35c0b3066f039a5e49f07faec2585270da15e37f` (tag `v5.1.0`)

## Automated tests

`npm test` result: **50 tests, 50 passed, 0 failed, 0 skipped**.

`npm run test:coverage` result:

| File | Lines | Branches | Functions |
| --- | ---: | ---: | ---: |
| `client.js` | 100% | 100% | 100% |
| `index.js` | 100% | 100% | 100% |
| `lib/caveman.js` | 100% | 100% | 100% |
| `lib/config.js` | 100% | 100% | 100% |
| `lib/ledger.js` | 100% | 100% | 100% |
| `lib/report.js` | 100% | 100% | 100% |
| `lib/rtk.js` | 100% | 100% | 100% |
| `lib/tool-transform.js` | 100% | 100% | 100% |
| **All** | **100%** | **100%** | **100%** |

The coverage command enforces 100% thresholds; a regression fails the command. Coverage is for plugin-owned runtime JavaScript, not the vendored RTK binary or upstream Caveman source.

Tested areas:

- Host registration, cleanup, event wiring, owner-only RPC, local command dispatch.
- Client rendering: matching subject, loading, refresh, error, retry, negative net, official gain unavailable, both named cards.
- Accounting: deduplication, missing usage, missing/invalid ledger data, normalization, RTK byte totals, and negative net values.
- RTK command allowlist: all mappings/rejections, shell composition rejection, critical-signal guard, foreground/truncated/error gating.
- Fail-open behavior: missing binary, spawn errors, nonzero exit, timeout, abort, oversized output, stderr, empty/unchanged result, larger delivered text, storage/accounting errors.
- Real RTK filters: all advertised filter names accepted; representative git log/diff, grep, and pytest facts preserved.
- End-to-end real filter: condensed result includes a pointer; saved original is byte-for-byte identical; ledger savings match delivered bytes.
- Static network guard: runtime code has no network client, LLM transport hook, proxy variable, certificate mutation, or provider override; the patch contains only the plugin insert.

## Live installation and UI checks

- Installed through the DSH plugin manager from `C:\Users\yh\.dsh\plugins\ultra-saver`.
- Installation result: stage `enable`, application `applied`, warnings `[]`, installed bundle `@local/ultra-saver` `0.1.0`.
- The Plugins page showed **Ultra saver** as enabled and running.
- The plugin detail page rendered the **Savings** section with **Caveman stats** and **RTK gain** cards after the client bundle loaded.
- The page showed observed provider usage, labeled estimates, gross/net savings, scoped RTK bytes/tokens, and official RTK gain totals separately.
- The Refresh action worked and updated `Updated …`.
- The UX review found one non-blocking wording gap: negative net needed an explanation. Fixed by adding the negative-net note, estimated gross saving, and last-updated time. Final accessibility tree confirmed all three.
- Accessibility tree exposed the expected labels and actions. Real screenshots are in `C:\Users\yh\OneDrive\Documents\deepseek-harness\default-workspace\ultra-saver-ui-evidence\`.

## Live command check

- Typed `/ultra-saver rtk-gain` in the real DSH composer and submitted it.
- The command rendered locally and included the official `RTK gain` report and the ultra-saver-scoped section.
- The handler does not call any model or network API. It uses the same local statistics function as the UI.

## Live RTK check

- Created a temporary 60-commit git repository.
- Ran the simple command `git log --oneline -n 80` in it through the real `pwsh` tool.
- The enabled plugin delivered the first four commits plus `[+56 lines omitted]` and a full-original pointer.
- A temp fixture original file contained all 60 commits.
- Live ledger grew to 2 applied RTK attempts, 0 fallbacks, 1,551 original bytes to 273 delivered bytes for the first run, and a total of 2,556 bytes saved across the two verification runs. An end-to-end test independently validates exact original recovery.

## Lifecycle and connection checks

- Disabled the bundle in live DSH: the Caveman prompt retirement notice appeared and the client `plugins.detail.section` occupancy dropped to zero.
- Saved ledger and originals survived the disable.
- Re-enabled the bundle: application `applied`; the Caveman prompt returned; Savings slot was active again.
- Reloaded after source changes through the plugin manager; applied without a restart request.
- This same DSH session continued to receive provider responses and to execute tools before, after, and across those reloads. No proxy or LLM endpoint configuration was changed by the plugin.
- Provider connection reuse and cached input were visible in provider usage; plugin code never reads or writes those transport settings.

## Limits of this verification

- Accuracy tests use executable checks and representative output fixtures. No statistical A/B benchmark across every model/provider was run, and 100% test coverage is not a mathematical proof of zero accuracy regression on every possible input.
- Live UI verification was in the current desktop dark theme. Light theme, mobile layout, and screen-reader announcements were not live-tested; CSS uses host theme tokens and semantic controls.
- Only the currently configured DeepSeek provider was exercised live. The plugin is provider-neutral by construction and has no provider-specific branches.
- Official `rtk gain` includes all local records visible to RTK, not only ultra-saver use. The UI and command label that scope and show ultra-saver-only figures separately.

Development telemetry under `C:\Users\yh\.dsh\ultra-saver` was generated by these tests and was cleared after verification; the cleared directory is recreated on the next enabled event.
