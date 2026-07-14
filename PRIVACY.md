# Privacy Policy — TunnelVision for YouTube

_Last updated: July 14, 2026_

TunnelVision is a browser extension that helps you stay focused on YouTube by
filtering the recommendations sidebar to related videos and hiding distracting
surfaces (Shorts, the home feed). This policy explains exactly what the
extension does and does not do with your data.

## The short version

**TunnelVision does not collect, store, transmit, or sell any personal data.**
There are no analytics, no tracking, no accounts, and no TunnelVision servers.
Everything the extension does happens locally in your browser or on your own
computer.

## What the extension accesses, and why

- **YouTube page content (titles, channel names, video links).** The extension
  reads the text of the page you're viewing so it can decide which sidebar
  recommendations are related to the current video and hide the rest. This
  reading happens entirely in your browser. It is never sent anywhere.

- **Your settings.** Your preferences (matching method, strictness, which
  shields are on, pause/disable state) are stored using Chrome's
  `storage.sync` API. This data lives in your browser and, if you're signed
  into Chrome, is synced across your own devices by Google. It is not sent to
  us or any third party.

- **Local Ollama server (optional).** Only if you choose the "Local LLM
  (Ollama)" matching mode, the extension sends video titles to an Ollama server
  running on your own machine (by default `http://localhost:11434`) to compute
  semantic similarity. This traffic never leaves your computer, and this mode
  is off by default. If you never enable it, no such requests are made.

## What the extension does NOT do

- It does not collect or transmit browsing history.
- It does not use analytics or telemetry.
- It does not contain ads or trackers.
- It does not send any data to the developer or to third-party servers.
- It does not sell or share data with anyone.

## Permissions

- `storage` — to save your settings locally / via your own Chrome sync.
- Host access to `https://www.youtube.com/*` — so the extension can run only on
  YouTube and filter its recommendations.
- Host access to `http://localhost/*` and `http://127.0.0.1/*` — solely to reach
  a local Ollama server for the optional AI matching mode. Used only if you
  enable that mode.

## Changes to this policy

If this policy changes, the updated version will be posted at this same
location with a new "Last updated" date.

## Contact

Questions about privacy? Contact: **marco.margittai@gmail.com**
