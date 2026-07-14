# TunnelVision — Store visuals

Four clean, Apple-style feature visuals for the Chrome Web Store. Each is a
single luminous frosted-glass render + one short headline. No screenshots, no
slide-deck chrome. Every frame is exactly 1280×800.

Final images to upload: [`out/`](out/)

| # | File | Feature |
|---|------|---------|
| 01 | `out/01-related.png` | Only related videos |
| 02 | `out/02-shorts.png` | No Shorts, anywhere |
| 03 | `out/03-home.png` | A calmer homepage |
| 04 | `out/04-focus.png` | Focus that holds (hard to disable) |

## How it's built

- Feature visuals are AI-generated frosted-glass 3D renders (cohesive light /
  cool-blue palette), stored in [`img/gen/`](img/gen/).
- Each slide is plain HTML (`slides/*.html`) + one stylesheet
  (`slides/brand.css`). The render's square backdrop is dissolved into the
  luminous stage with a soft radial mask, so the visual floats with no box.
- Typography: self-hosted `Inter` (Apple-style, sentence case).

## Editing / re-rendering

- Copy: edit the headline/subhead in `slides/01-related.html` … `04-focus.html`.
- Look: edit `slides/brand.css`.
- Visuals: replace the PNGs in `img/gen/` (regenerate if desired).

Re-render all frames to `out/`:

```bash
cd marketing
node render.mjs
```

Uses Playwright's bundled Chromium at a 1280×800 viewport, scale factor 1.
(System Google Chrome headless SIGTRAPs in this sandbox, so Playwright is the
supported path; `render.sh` is kept only as a reference.)
