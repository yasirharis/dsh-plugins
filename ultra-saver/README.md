# Ultra saver

Provider-neutral token savings for DeepSeek Harness, combining two layers:

- **Caveman-style reply rules** make assistant prose terse without changing code, commands, facts, numbers, negation, uncertainty, or warnings.
- **RTK tool-output filtering** compresses eligible successful shell output through the vendored, pinned RTK 1.4.0 binary.

Both run at Harness extension points. The plugin never acts as a proxy and never changes LLM provider routes, endpoints, credentials, TLS, request headers, or proxy environment variables.

## Use

Enable **Ultra saver** in **Plugins**. Changes apply to subsequent model steps.

Open **Plugins → Ultra saver** and scroll to **Savings** to see two cards:

- **Caveman stats** — observed provider usage gathered from DSH assistant messages while the plugin is enabled, plus labeled token-saving estimates.
- **RTK gain** — the official `rtk gain` summary for all local RTK records, plus a separate ultra-saver-scoped view of bytes and estimated tokens removed.

The same information is available directly in chat without a model request:

```text
/ultra-saver caveman-stats
/ultra-saver rtk-gain
/ultra-saver
```

The bare command shows both reports.

## Safety behavior

- A shell command **always runs first**; RTK only filters captured text through stdin. Original commands are never rewritten or re-executed.
- Only simple commands that map to an allowlisted RTK filter use it. Pipelines, redirections, substitutions, compound commands, background or promoted jobs, and unknown commands stay unchanged.
- Non-zero exits, any error/failure/warning/exception/panic signal, stderr markers, and truncated output bypass RTK.
- Delivered text is used only when it is smaller than the original **including** its recovery pointer.
- Before condensing, the exact original text is saved under `<dataDir>/originals`. The condensed result includes that absolute path. Use the normal file-read tool to inspect it; no new model-facing retrieval tool is added.
- Missing RTK, spawn errors, timeouts, empty/unchanged output, and accounting failures fail open to the original tool result.
- Disabling the plugin removes its prompt section, listeners, command, RPC, and any active RTK child process. Existing original files and ledger stay on disk so recovery pointers are not broken.

## What the numbers mean

**Observed:** input, output, cache, reasoning, and reply counts come from provider usage carried by committed DSH `assistant/message` events seen since the plugin was enabled. Missing provider usage is counted and shown separately.

**Estimated:** the counterfactual "without Caveman" baseline is not observable. The current estimate applies `estimatedOutputReductionPercent` (default 20%) to visible assistant prose only; fenced code and tool-call payloads are excluded. It then subtracts the estimated Caveman prompt cost recorded for each assistant reply. Prompt size uses UTF-8 bytes / 4. Net savings can be negative when rule overhead exceeds estimated output savings. No USD estimate is made.

**RTK scoped:** original and delivered byte counts are measured by the plugin, including the recovery pointer in delivered bytes. Tokens are an estimate from UTF-8 bytes / 4. The **official RTK gain** card is RTK's own report over all local RTK records and may include unrelated RTK use; it is never presented as ultra-saver-only savings.

## Configuration

Override fields in the `ultra-saver` row's `config` in the active profile patch.

| Field | Default | Meaning |
| --- | --- | --- |
| `cavemanLevel` | `"full"` | `"lite"`, `"full"`, or `"ultra"` reply compactness. |
| `rtkEnabled` | `true` | Enable eligible captured-output filtering. |
| `rtkPath` | vendored binary | RTK executable path. Relative paths resolve under the home directory. |
| `rtkTimeoutMs` | `2500` | Per-filter timeout, 50–60000 ms. `gain` has a 2000 ms floor. |
| `rtkMaxInputBytes` | `200000` | Larger output bypasses RTK. |
| `rtkMinInputBytes` | `256` | Smaller output bypasses RTK. |
| `estimatedOutputReductionPercent` | `20` | Only affects Caveman savings estimates, 0–100. |
| `dataDir` | `~/.dsh/ultra-saver` | Local ledger and original-output directory. Relative paths resolve under the home directory. |

## Data and privacy

The plugin makes no runtime network requests. It stores a local JSON ledger at `<dataDir>/ledger.json` and original tool text at `<dataDir>/originals/`. Original files can contain sensitive command output; they are unencrypted local files. To erase all saved statistics and originals, disable the plugin and delete that data directory. No statistics or content are uploaded.

## Limits

- RTK integration covers only simple allowlisted command forms; complex shell commands intentionally receive no filtering.
- Prompt compliance differs by model and provider. The extension mechanism is provider-neutral and has no provider-specific branches, but savings and style consistency are not guaranteed to be identical everywhere.
- Runtime statistics begin when the plugin first observes events; older session history is not backfilled. The ledger survives a plugin disable/enable.
- "100% coverage" refers to automated tests of the plugin's own runtime JavaScript (lines, branches, functions) and the documented compatibility cases. It is not a claim that every possible model answer is error-free.
- If the original file is deleted or the data directory is removed, its recovery pointer no longer works.

## Testing

From this directory:

```text
npm test
npm run test:coverage
```

The tests cover the host wiring, client UI, ledger/accounting, fail-open paths, RTK stdin/gain behavior, real pinned RTK filters, exact-original recovery, and a static guard against network/provider/proxy APIs in runtime code. React and `react-test-renderer` are development-only dependencies for the client tests; the installed plugin does not import them.

Latest recorded results and live verification notes: [TEST_REPORT.md](TEST_REPORT.md).

## Provenance and licenses

- Vendored **RTK 1.4.0** Windows binary and Apache-2.0 license: [rtk-ai/rtk](https://github.com/rtk-ai/rtk). SHA-256 and source metadata are in `vendor/rtk/vendor.json`.
- Upstream **Caveman** response skill at commit `35c0b3066f039a5e49f07faec2585270da15e37f` (tag v5.1.0), Apache-2.0: [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman). The upstream `SKILL.md`, license, and notice are in `vendor/caveman/`; `lib/caveman.js` is the shortened DSH adaptation.
