# TUNNELVISION — YouTube

A Chrome extension that keeps YouTube on-task. It runs three focus "shields", all **on by default**:

1. **Related videos only** — on a watch page, the sidebar shows only videos related to the topic of the video you're currently watching; everything off-topic is hidden.
2. **Remove Shorts** — hides Shorts everywhere (home/subscription shelves, grid & sidebar cards, the Shorts nav entry) and can redirect a `/shorts/<id>` link to the normal player.
3. **Hide home feed** — removes the homepage recommendation wall so opening YouTube's home page isn't an infinite scroll trap.
Plus plain preferences (normal on/off toggles, no friction):

- **Watch Later on top** — pins the **Watch later** entry to the top of YouTube's left sidebar and hides the **Home** entry, so your saved videos are the first thing you reach instead of the recommendation feed.
- **Watch Later in sidebar** — while watching a video, injects a "From your Watch Later" block with a few of your saved videos at the top of the recommendations sidebar. It fetches your Watch Later playlist same-origin (using your existing login), caches it for ~10 minutes, and shows a fresh random selection per video.

## Temporary, hard-to-defeat disabling

You can't just switch a shield off permanently. To take a break you:

- pick a duration (**5 / 15 / 30 min**), and
- **press and hold** the "Hold to turn off" button for 2 seconds (intentional friction — no accidental or impulsive disabling).

When the timer runs out, the shield **turns itself back on automatically**. A live countdown shows how long is left, and you can "Resume" (re-enable) early with a single tap.

## Interface

The popup and settings use a native **Apple / iOS-style** design: grouped rounded cards, a segmented duration control, iOS switches, system colors, SF fonts, and full light/dark mode.

## Install (unpacked / developer mode)

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select this folder.
4. Open YouTube — the shields are active immediately.

Click the TUNNELVISION toolbar icon for the shield controls; use **Advanced settings** for related-video tuning and AI mode.

## Related-videos matching (choose in Advanced settings)

- **Keyword overlap (default, local, free, private).** Compares significant words in each recommendation's title/channel against the current video's keywords. Nothing leaves your browser. Tunable strictness (minimum shared keywords) and an "always keep same channel" option. Kept videos show an "N matches" badge.
- **Local LLM via Ollama (semantic ranking, private, free).** Ranks each recommendation by *meaning* using a local embedding model (default `nomic-embed-text`) served by [Ollama](https://ollama.com) on your own machine, and shows a color-coded **match %** on each kept video (green ≥85%, blue ≥75%, orange below). Videos under the similarity threshold are hidden. Setup: install Ollama and run `ollama pull nomic-embed-text`. Configurable endpoint/model + threshold. Falls back to keyword mode if Ollama isn't reachable.

## Turning shields off

Shields are designed to resist impulsive disabling:

- **Temporary pause (popup):** press and hold "Hold to turn off" for 2 s, choosing a 5/15/30 min duration. It **auto re-enables** when the timer ends.
- **Full disable (Advanced settings):** intentionally hard and escalating. First it nudges you toward a long pause (2 / 8 / 24 hours) that still comes back automatically. Only if you insist do you reach a **type-to-confirm** step where you must type an exact phrase (e.g. `disable remove shorts`) to kill the shield for good. A fully disabled shield never turns itself back on.
- **Re-enabling is always instant** — one tap in the popup or Advanced settings.

## Files

- `manifest.json` — MV3 manifest (name: `TUNNELVISION - Youtube`).
- `content.js` — the three shields + snooze logic (runs on YouTube).
- `styles.css` — hidden-item, badge, and home-overlay styling.
- `background.js` — service worker; computes embeddings via a local Ollama server for semantic mode.
- `popup.html` / `popup.css` / `popup.js` — Apple-style control popup with hold-to-disable.
- `options.html` / `options.js` — settings page.
- `icons/` — TUNNELVISION logo at 16/32/48/128 px.

## Settings reference

| Setting | Where | Default |
| --- | --- | --- |
| Shield snooze duration | Popup | 5 min |
| Related matching method | Options | Keywords (local) |
| Minimum shared keywords | Options | 1 |
| Keep same channel | Options | On |
| Show match badge | Options | On |
| Watch Later on top (hide Home) | Popup | On |
| Watch Later in sidebar | Popup | On |
| Redirect Shorts to normal player | Options | On |
| Ollama endpoint / model | Options | `http://localhost:11434` / `nomic-embed-text` |
| Similarity threshold | Options | 0.75 |
| Disable a shield completely | Options (type-to-confirm) | — |

State (settings + snooze timestamps) is stored in `chrome.storage.sync`.

## Notes & limitations

- YouTube's DOM changes over time. If a shield stops working after a redesign, the selectors in `content.js` are where to update them (`REC_SELECTORS`, `getSecondaryContainer`, `SHORTS_CONTAINER_SELECTORS`, the home-page selectors in `styles.css`).
- The extension only reads page content, fetches your Watch Later (same-origin), and — in Ollama mode — talks to your local Ollama server. No analytics, no cloud calls.

## Privacy

- **Keyword mode:** everything happens in your browser; no data leaves your machine.
- **Ollama mode:** recommendation titles and the current video's title/channel are sent to your **local** Ollama server (e.g. `http://localhost:11434`) to compute embeddings. Still nothing leaves your machine.
