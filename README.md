# DSH plugins

Four local plugins for DeepSeek Harness (DSH). They work in the Desktop app and the Web GUI.

## The plugins

| Plugin | What it does | How to use it |
| --- | --- | --- |
| [Web access](./web-access/README.md) | Serves this Host's Web GUI at `http://127.0.0.1:19387/` so an ordinary browser shares the same workspace and sessions as Desktop. | Enable **Web access**, then open `http://127.0.0.1:19387/` on the same computer. Loopback only. With the default `autoLogin: true`, local visits sign in automatically. |
| [Skill manager](./skill-manager/README.md) | Adds per-session skill switches to the right sidebar. | Open the right sidebar from a conversation, choose **Skills**, and toggle skills for the current session. Changes apply from the next model step. |
| [Ultra saver](./ultra-saver/README.md) | Saves tokens with terse Caveman-style replies and RTK filtering of eligible successful shell output. Failed, warning, or unsupported output stays unchanged, and the exact original is saved before condensing. | Enable it; both layers apply to subsequent model steps. Run `/ultra-saver` in chat, or `/ultra-saver caveman-stats` and `/ultra-saver rtk-gain` for separate reports. Statistics also appear under **Plugins → Ultra saver → Savings**. |
| [Mic mode](./mic-mode/README.md) | Adds a hold-to-talk mic to the composer for English and Bahasa Indonesia. Release to insert the transcript; nothing sends automatically. | Hold the **Hold to talk** mic beside the model selector while speaking, then release. On first use, allow microphone access and hold again. Also works at the local Web access address. Needs a DeepSeek account or API key. |

Each plugin has its own README with configuration, limitations, and details.

## Requirements

- A recent DSH release with the **Plugins** page. The current manifests declare DSH `^0.3.0-rc.5` for Mic mode, Skill manager, and Ultra saver, and `^0.3.0-rc.2` for Web access.
- `pnpm` on the `PATH` of the machine running the DSH Host, unless the DSH launcher supplies its own package manager. The plugin manager uses it to install local bundles.

## Install

Install once per DSH profile. Desktop and Web use the same **Plugins** page, so the steps are the same.

1. Clone this repository on the machine running the DSH Host:

   ```sh
   git clone https://github.com/yasirharis/dsh-plugins.git
   ```

2. Open DSH — **Desktop**, or the Web GUI in a browser — and select **Plugins** in the sidebar.
3. Select **Add plugin**.
4. Enter the absolute path of one plugin directory and install it. The path must be a plugin folder containing `package.json`, not the repository root. For example:

   ```text
   C:\Users\you\dsh-plugins\web-access
   C:\Users\you\dsh-plugins\skill-manager
   C:\Users\you\dsh-plugins\ultra-saver
   C:\Users\you\dsh-plugins\mic-mode
   ```

   On macOS or Linux, use paths such as `/home/you/dsh-plugins/web-access`. Repeat for each plugin.
5. Confirm each bundle is switched on in **Plugins**. Newly installed bundles are enabled by default; turn on any that are off.

When using DSH in a browser, **Add plugin** reads files from the Host's filesystem, not from the browser's computer. If the Host runs on another machine, clone the repository there and enter that machine's path.

## Use in Desktop

With a DSH Desktop profile, enable the plugins in **Plugins**. **Skill manager** adds its **Skills** tab to the right sidebar. **Ultra saver** adds its **Savings** section and slash command. **Mic mode** adds its hold-to-talk button to the composer in both the Desktop window and the browser. **Web access** opens a loopback browser endpoint for the Desktop Host; open it on the same computer and choose a session. The browser and Desktop window show the same sessions and live activity. Keep the built-in **Voice input** experimental plugin off while Mic mode is on, because both compose the same speech service.

## Use in Web

Open the Web GUI URL printed by `dsh web` in a browser. Install and enable the plugins in **Plugins** exactly as above. **Skill manager**, **Ultra saver**, and **Mic mode** use the browser UI directly. **Web access** adds a separate fixed-address entry point to the same Host, normally `http://127.0.0.1:19387/`; it is useful for reaching a Desktop or Web Host at a stable local URL. If you change its `host` or `port`, use the new address. The Mic mode button appears there too; its mic capture works on the loopback HTTP address without extra setup.

**Security:** the Web access endpoint is plain HTTP and listens only on loopback by default. Automatic sign-in allows the next top-level visit without a password. Set `autoLogin: false` and reload the bundle if you need the Host's normal sign-in flow. Do not expose the endpoint through a tunnel or proxy without access control; see the [Web access README](./web-access/README.md) for the `autoLoginHosts` and trusted-host configuration.
