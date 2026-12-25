# Mic mode

A hold-to-talk microphone for the DeepSeek Harness composer. Hold the mic,
speak in English or Bahasa Indonesia, and release to insert an editable
transcript into the draft. Nothing is sent to the agent automatically.

## Use

1. Open a conversation in the Desktop app or the Web GUI.
2. Find the **Hold to talk** mic beside the model selector. On a narrow screen
   it shows **Hold**, with **EN/ID auto**. On first use, press it once and
   allow microphone access when prompted, then hold it again.
3. Hold the button with the mouse or a finger while speaking. Release to
   transcribe and insert.
4. Review or edit the transcript, then send the message yourself.

Keyboard: focus the mic with Tab, then hold Space or Enter instead of the
mouse. Escape cancels a recording. During transcription, the X button cancels
the request. If the draft changed while recognition was running, choose
**Insert** to add the transcript at the current cursor or dismiss it. After a
successful keyboard or assistive-technology dictation, focus returns to the
composer at the end of the draft.

Screen-reader or switch activation that sends a click to the mic toggles
recording: the button reads **Stop recording** while active, and X cancels.
Mouse and touch use hold-to-talk as described above.

The badge **EN/ID auto** means English and Bahasa Indonesia are both accepted
and DeepSeek detects the spoken language automatically. The
[speech API](https://api-docs.deepseek.com/guides/asr/) has no language
parameter, so no language selection is needed.

## Requirements

- DeepSeek Harness `0.3.0-rc.5` (declared and tested there).
- A signed-in DeepSeek account or a configured DeepSeek API key. The plugin
  uses DeepSeek cloud speech recognition through the Host's existing
  credentials; it adds no credential or configuration UI.
- A working microphone. Browser capture needs a secure context: HTTPS or a
  loopback address such as `http://127.0.0.1:19387/` or
  `http://127.0.0.1:64294/`. Both addresses are loopback, so **Web access**
  needs no extra plugin configuration. Allow microphone access when the
  browser or Desktop asks; the plugin tells you to hold the mic again once
  access is allowed.

## Install

Install the directory containing `package.json`, not the repository root:

```text
C:\Users\yh\.dsh\plugins\mic-mode
```

Open **Plugins → Add plugin**, enter that path, and install. Reload the page if
the button does not appear immediately. The plugin is already installed in
the current Desktop profile.

Mic mode composes the shipped `@deepseek-ai/dsh-experimental-speech-to-text`
service and `@deepseek-ai/dsh-speech-to-text-deepseek` provider in its bundle
patch. Keep the built-in **Voice input** experimental plugin off while Mic
mode is on: both compose the same speech service. Turning Mic mode off removes
its mic button, speech rows, and Connection RPC channel.

## How it works

- The browser captures the microphone with `getUserMedia`. It resamples the
  recording to 16 kHz mono PCM16 WAV locally and keeps it in memory.
- One complete recording goes to the Host through the existing
  owner-authenticated Connection RPC channel at `/mic-mode`.
- The Host validates the WAV and limits, calls the configured
  `speechToText` service, and forwards the audio to DeepSeek's
  `/v1/tools/asr` endpoint using the existing DeepSeek account or API key.
- The returned text is inserted into the composer at the cursor. It is not a
  session event until you send the message.

Audio is transient: the Host does not write it to disk or attach it to a
session. DeepSeek receives it for recognition, and cloud recognition is billed
to the signed-in account or API key. There is no local/offline recognizer in
this bundle.

## Limits and recovery

- Cloud recognition requires a network connection and a DeepSeek credential.
  If no credential is available, the button reports the problem; sign in or
  configure an API key and try again.
- One recording is limited to 120 seconds and 4 MiB. It ends automatically at
  the limit.
- Releasing before capture starts cancels the hold. Releasing after pressing
  the mic to open the first permission prompt does not cancel that prompt;
  allow access, then hold again. Switching away from the page or the window
  during recording cancels it and releases the microphone.
- Leaving the microphone permission prompt by allowing access does not
  cancel setup; the plugin then tells you to hold the mic again. Dismissing
  the prompt returns to the error message and never records.
- Microphone capture is unavailable on an insecure non-loopback HTTP address.
  Use HTTPS for a reverse proxy, or open the loopback Web access address.
- There is no streaming transcript, wake word, local model, or automatic send.
- Recognized-language hints are not sent; DeepSeek auto-detects English and
  Bahasa Indonesia from the audio.

## Verification

Verified on 2026-12-25 against DSH `0.3.0-rc.5` in the installed profile:

- The bundle installed and applied; the Host speech rows are active and the
  `conversation.input.activity` slot has one Mic mode occupant.
- `http://127.0.0.1:19387/` (the **Web access** endpoint): holding the mic,
  releasing, and transcribing inserted the exact English sentence and the
  exact Indonesian sentence from synthetic speech fixtures.
- No text was inserted while the button was held; it was inserted only after
  release. Holding Space on the focused mic preserved existing draft text
  (`Note: `), inserted after it, returned focus to the composer, and let a
  following keystroke append at the end. A screen-reader-style click toggled
  recording, showed **Stop recording** and a Cancel button, and returned
  focus after insertion. Escape cancelled a recording without inserting
  text. A denied microphone showed the permission message.
- Releasing during a simulated first microphone permission wait left the
  setup alive and the follow-up hold recorded successfully. When
  transcription returned after the draft had changed, the conflict kept the
  transcript: pressing the mic again did not discard it, and **Insert**
  placed it at the current cursor.
- At 390 px, the mic stayed anchored to its right edge when recording began
  (centre shift about 7 px instead of moving to the far left), **Listening…**
  and the wrapped permission message were fully readable, and there was no
  horizontal overflow in either light or dark theme. The Plugins page
  rendered the Mic mode title, description, and original icon.
- The Desktop window's composer rendered the same mic button. Disabling the
  bundle removed the slot occupant and Host speech rows; enabling it restored
  both, and a follow-up Web access recording still transcribed correctly.
- No Mic mode client error or slot crash was logged during those checks.

The checks used a controlled Chromium with synthetic microphone audio. A
physical microphone and a real browser permission dialog were not exercised;
the permission-wait step was simulated, while actual Chromium microphone
permission denial and capture were tested. The Desktop window's interactive
click path was not exercised; Windows denied foreground access for CUA input.
The Desktop page and Web access page use the same client module and Host RPC
path.
