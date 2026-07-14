# Chrome Web Store — Launch Kit

Everything you need to paste into the Developer Dashboard when publishing
**TunnelVision — Focus for YouTube**. Upload file: `tunnelvision-youtube-v1.0.0.zip`.

---

## 1. Store listing tab

**Item name**
```
TunnelVision — Focus for YouTube
```

**Summary (short description, ≤132 chars)**
```
Filter YouTube's sidebar to related videos, hide Shorts and the home feed. A focus shield that's hard to switch off.
```

**Category:** Productivity

**Language:** English

**Detailed description** (paste into the description box):
```
TunnelVision turns YouTube into a place you visit on purpose — not a place that
keeps you scrolling.

It works as a set of "shields" you can toggle on:

• RELATED VIDEOS ONLY
Filters the recommendations sidebar so you only see videos related to what
you're already watching. No more rabbit holes off the side of the screen.
Choose fast keyword matching (instant, zero setup) or optional local-AI
semantic ranking via Ollama for smarter matches — with a match % on each kept
video.

• REMOVE SHORTS
Hides Shorts everywhere — shelves, grid items, the sidebar entry — and can open
any /shorts/ link in the normal player instead.

• HIDE THE HOME FEED
Replaces the endless recommendation wall on the YouTube home page with calm
empty space, so opening YouTube doesn't immediately pull you in.

BUILT TO ACTUALLY HELP YOU FOCUS
Shields are meant to stay on. Pausing a shield is always temporary and turns
itself back on automatically. Turning one off for good takes a deliberate,
friction-filled confirmation — so a moment of weakness doesn't undo your setup.

PRIVATE BY DESIGN
No accounts, no analytics, no tracking, no servers. Everything runs locally in
your browser. The optional AI mode talks only to an Ollama server on your own
computer — nothing ever leaves your machine.

Clean, native-feeling controls in both the toolbar popup and the settings page.
```

---

## 2. Privacy tab (required)

**Single purpose description:**
```
TunnelVision helps users stay focused on YouTube by filtering the
recommendations sidebar to videos related to what they're watching and hiding
distracting surfaces such as Shorts and the home feed.
```

**Permission justifications:**

- **storage**
```
Stores the user's own preferences (which shields are on, matching method,
strictness, pause/disable state). No personal data; never transmitted.
```

- **Host permission: https://www.youtube.com/**
```
The extension only runs on YouTube. It reads the current page's video titles
and channel names locally to decide which sidebar recommendations are related
and hides the rest. This data is processed in the browser and never sent
anywhere.
```

- **Host permission: http://localhost/ and http://127.0.0.1/**
```
Used only for the optional "Local LLM (Ollama)" matching mode, to reach an
Ollama server running on the user's own machine (default localhost:11434) for
on-device semantic ranking. This mode is off by default and no data leaves the
user's computer.
```

- **Remote code:** No — the extension does not load or execute remote code.

**Data usage disclosures** — check these on the form:
- Does NOT collect or use personally identifiable information.
- Does NOT collect health, financial, authentication, personal comms, location,
  web history, or user activity data.
- Certify: data is not sold to third parties; not used for unrelated purposes;
  not used for creditworthiness/lending.

**Privacy policy URL:** _(see section 4 — you must host `PRIVACY.md` and paste the URL here)_

---

## 3. Graphics assets you still need to create

The dashboard won't let you publish without at least one screenshot.

- **Store icon:** 128×128 — already included (`icons/icon-128.png`). ✅
- **Screenshots (required):** at least 1, ideally 3–5. Size **1280×800** or
  **640×400** PNG/JPG. Suggestions:
  1. A YouTube watch page with the filtered sidebar + match % badges.
  2. The toolbar popup showing the shields.
  3. The settings page.
  4. The home page with the feed hidden.
  How to capture on macOS: press `⌘⇧4`, drag to select, then resize/pad to
  1280×800 in Preview (Tools → Adjust Size / add canvas).
- **Small promo tile (optional but recommended):** 440×280.
- **Marquee (optional):** 1400×560.

---

## 4. Host the privacy policy (required URL)

You have `PRIVACY.md` in this repo but no public URL yet. Easiest path:

1. Create a public GitHub repo and push this project.
2. Either:
   - Link directly to the file, e.g.
     `https://github.com/<you>/<repo>/blob/main/PRIVACY.md`, or
   - Enable **GitHub Pages** (Settings → Pages → deploy from `main`) and link to
     the rendered page.
3. Before publishing, replace `YOUR_EMAIL_HERE` in `PRIVACY.md` with a real
   contact email.
4. Paste the URL into the dashboard's Privacy policy field.

---

## 5. Submission checklist

- [ ] Registered developer account + $5 fee paid ✅ (done)
- [ ] Uploaded `tunnelvision-youtube-v1.0.0.zip`
- [ ] Item name, summary, detailed description filled in
- [ ] Category = Productivity, language set
- [ ] At least one 1280×800 screenshot uploaded
- [ ] Single-purpose + all permission justifications filled in
- [ ] Data-usage disclosures completed and certified
- [ ] `PRIVACY.md` hosted; email placeholder replaced; URL pasted
- [ ] Submit for review (typically hours–days)

---

## Notes / heads-up

- **AI mode is optional and off by default.** Keyword mode works with zero
  setup, so first-time users have a working extension immediately. On install,
  the settings page opens automatically, and the AI mode includes a one-click
  "Copy setup prompt" that installs Ollama via the user's own AI assistant.
- The `localhost` host permission can draw a reviewer question; the
  justification above explains it. If review pushes back, you can optionally
  ship a build without the Ollama mode (keyword-only) — ask and I'll prepare it.
- Using "YouTube" in the name is generally accepted for compatible tools, but if
  review objects on trademark grounds, rename to something like "TunnelVision —
  Focus Mode" and describe YouTube in the text instead.
