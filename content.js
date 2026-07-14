/*
 * TUNNELVISION — YouTube content script
 *
 * Two focus "shields", ON by default, that can only be turned off temporarily
 * via a snooze timestamp (snoozeUntil, ms epoch). When the snooze expires the
 * shield turns itself back on automatically. Turning one off is done from the
 * popup with a press-and-hold gesture (intentional friction).
 *   1. related — sidebar on /watch shows only videos related to the current topic
 *   2. shorts  — removes Shorts everywhere (shelves, grid items, nav, /shorts/ pages)
 *   3. home    — hides the homepage recommendation feed
 *
 * Plus one plain preference (no friction):
 *   watchLaterOnTop — pins "Watch later" to the top of the left sidebar and
 *   hides the "Home" entry.
 */

const DEFAULTS = {
  // related-videos tuning
  relatedMode: "local", // "local" | "ollama"
  minSharedKeywords: 1,
  keepSameChannel: true,
  showBadges: true,
  aiThreshold: 0.75,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "nomic-embed-text",
  // snooze timestamps (ms epoch). 0 / past = shield active (unless disabled).
  snoozeRelated: 0,
  snoozeShorts: 0,
  snoozeHome: 0,
  // hard, permanent kill switches (set from Advanced settings with friction).
  disabledRelated: false,
  disabledShorts: false,
  disabledHome: false,
  redirectShorts: true, // turn /shorts/<id> into a normal /watch page
  // plain preferences
  watchLaterOnTop: true,
  watchLaterInSidebar: true, // inject a few Watch Later videos into the watch sidebar
  watchLaterCount: 4,
};

let settings = { ...DEFAULTS };

function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// A shield is active (running) only if it isn't permanently disabled and isn't
// currently snoozed.
function isActive(feature) {
  if (settings["disabled" + cap(feature)]) return false;
  return Date.now() >= (settings["snooze" + cap(feature)] || 0);
}

// ============================================================
// Shared text utilities
// ============================================================

const STOPWORDS = new Set(
  (
    "the a an and or but if then else for to of in on at by with from into over " +
    "under again further once here there all any both each few more most other some " +
    "such no nor not only own same so than too very can will just don should now this " +
    "that these those i me my we our you your he she it they them his her its is are was " +
    "were be been being have has had do does did how what why when where who which whom " +
    "official video full hd new best top vs ft feat episode part live watch youtube shorts " +
    "com www subscribe channel like comment reaction review tutorial guide explained"
  ).split(/\s+/)
);

function tokenize(text) {
  if (!text) return [];
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (t) => t.length >= 3 && !STOPWORDS.has(t)
  );
}

// ============================================================
// Feature 1: Related-videos-only sidebar
// ============================================================

function getMetaContent(selector) {
  const el = document.querySelector(selector);
  return el ? el.getAttribute("content") || "" : "";
}

function getCurrentVideoTopic() {
  const titleEl =
    document.querySelector(
      "h1.ytd-watch-metadata #video-title, h1.ytd-watch-metadata yt-formatted-string, h1.ytd-watch-metadata"
    ) || document.querySelector("h1.title");
  const title = (titleEl && titleEl.textContent) || getMetaContent('meta[name="title"]');
  const keywords = getMetaContent('meta[name="keywords"]');
  const channelEl = document.querySelector(
    "ytd-watch-metadata ytd-channel-name a, #owner #channel-name a, ytd-video-owner-renderer #channel-name a"
  );
  const channel = (channelEl && channelEl.textContent) || "";
  const descEl = document.querySelector(
    "ytd-watch-metadata #description, #description-inline-expander, #description"
  );
  const description = (descEl && descEl.textContent ? descEl.textContent : "").slice(0, 400);

  const tokens = new Set([...tokenize(title), ...tokenize(keywords), ...tokenize(description)]);
  return {
    title: (title || "").trim(),
    channel: channel.trim(),
    text: [title, keywords, channel, description].filter(Boolean).join(" "),
    tokens,
    ready: tokens.size > 0,
  };
}

const REC_SELECTORS = [
  "ytd-compact-video-renderer",
  "yt-lockup-view-model",
  "ytd-compact-radio-renderer",
];

function getSecondaryContainer() {
  return (
    document.querySelector("ytd-watch-next-secondary-results-renderer #items") ||
    document.querySelector("#secondary #items") ||
    document.querySelector("#related #items")
  );
}

function getRecommendationItems() {
  const container = getSecondaryContainer();
  if (!container) return [];
  return Array.from(container.querySelectorAll(REC_SELECTORS.join(",")));
}

function getItemInfo(item) {
  // Handle both the classic (#video-title) and newer lockup layouts. The
  // lockup title class has varied (…__title / …-wiz__title), so match by
  // attribute substring to be resilient.
  const titleEl =
    item.querySelector("#video-title") ||
    item.querySelector("span#video-title") ||
    item.querySelector("a#video-title-link") ||
    item.querySelector("[class*='lockup-metadata'][class*='title']") ||
    item.querySelector("h3 a, h3 span");
  let title =
    (titleEl &&
      (titleEl.getAttribute("title") || titleEl.textContent || titleEl.getAttribute("aria-label"))) ||
    "";
  if (!title) {
    // Fallback: the main watch/shorts link often carries the title.
    const link = item.querySelector('a[href*="/watch"], a[href^="/shorts/"]');
    if (link) {
      title = link.getAttribute("title") || link.getAttribute("aria-label") || link.textContent || "";
    }
  }
  const channelEl = item.querySelector(
    "ytd-channel-name #text, .yt-content-metadata-view-model__metadata-text, #channel-name #text, .yt-content-metadata-view-model-wiz__metadata-text"
  );
  const channel = (channelEl && channelEl.textContent) || "";
  return { title: title.trim(), channel: channel.trim() };
}

function localIsRelated(topic, info) {
  const recTokens = new Set(tokenize(info.title));
  let shared = 0;
  for (const t of recTokens) if (topic.tokens.has(t)) shared++;
  const sameChannel =
    settings.keepSameChannel &&
    info.channel &&
    topic.channel &&
    info.channel.toLowerCase() === topic.channel.toLowerCase();
  return { related: shared >= settings.minSharedKeywords || sameChannel, shared, sameChannel };
}

// Reveal-based gating: while the related shield is active on a watch page we add
// `tv-related-active` to <html>, which hides EVERY sidebar item via CSS. We then
// add `tv-rel-show` only to items confirmed related, so unfiltered videos are
// never visible — they just never get revealed.
const REVEAL = "tv-rel-show";
const BADGE_CLASS = "tv-badge";

function setRelatedGate(on) {
  document.documentElement.classList.toggle("tv-related-active", on);
}

function showItem(item) {
  item.classList.add(REVEAL);
}

function hideItem(item) {
  item.classList.remove(REVEAL);
  const badge = item.querySelector(`.${BADGE_CLASS}`);
  if (badge) badge.remove();
}

// score (0..1) optionally color-ranks the badge; omit for keyword badges.
function addBadge(item, text, score) {
  if (!settings.showBadges) return;
  const bg =
    typeof score === "number"
      ? score >= 0.85
        ? "rgba(10,122,60,0.92)"
        : score >= 0.75
          ? "rgba(10,132,255,0.92)"
          : "rgba(255,149,0,0.92)"
      : "";
  let badge = item.querySelector(`.${BADGE_CLASS}`);
  // Idempotent: skip DOM writes when nothing changed, otherwise we'd trigger a
  // mutation on every pass and spin the observer -> run loop forever.
  if (badge && badge.textContent === text && badge.dataset.bg === bg) return;
  if (!badge) {
    badge = document.createElement("div");
    badge.className = BADGE_CLASS;
    item.style.position = item.style.position || "relative";
    item.appendChild(badge);
  }
  badge.textContent = text;
  badge.style.background = bg;
  badge.dataset.bg = bg;
}

// Remove all reveal marks + badges (items fall back to hidden while the gate is
// on, or fully visible once the gate is off).
function clearReveals() {
  document.querySelectorAll("." + REVEAL).forEach((el) => el.classList.remove(REVEAL));
  document.querySelectorAll("." + BADGE_CLASS).forEach((b) => b.remove());
}

// Turn the shield off entirely: show everything normally.
function clearRelatedAll() {
  setRelatedGate(false);
  clearReveals();
}

function applyRelatedLocal(topic) {
  setRelatedGate(true);
  const items = getRecommendationItems();
  let hidden = 0;
  for (const item of items) {
    const info = getItemInfo(item);
    // No detectable title = can't judge it = leave it hidden (noise).
    if (!info.title) {
      hideItem(item);
      hidden++;
      continue;
    }
    const { related, shared, sameChannel } = localIsRelated(topic, info);
    if (related) {
      showItem(item);
      addBadge(item, sameChannel ? "same channel" : `${shared} match${shared === 1 ? "" : "es"}`);
    } else {
      hideItem(item);
      hidden++;
    }
  }
  return { total: items.length, hidden };
}

let aiSimCache = new Map();
let aiCurrentKey = "";
// Safety cap on how many *new* titles we embed in a single request.
const MAX_AI_CANDIDATES = 40;

async function applyRelatedAI(topic) {
  setRelatedGate(true);
  const items = getRecommendationItems();
  if (items.length === 0) return { total: 0, hidden: 0 };
  if (aiCurrentKey !== topic.text) {
    aiSimCache = new Map();
    aiCurrentKey = topic.text;
  }
  const entries = items.map((item) => ({ item, info: getItemInfo(item) }));

  // Embed every not-yet-cached title (bounded by the safety cap).
  const toCompute = [];
  const seen = new Set();
  for (const { info } of entries) {
    if (info.title && !aiSimCache.has(info.title) && !seen.has(info.title)) {
      seen.add(info.title);
      toCompute.push(info.title);
      if (toCompute.length >= MAX_AI_CANDIDATES) break;
    }
  }
  if (toCompute.length > 0) {
    try {
      const res = await chrome.runtime.sendMessage({
        type: "computeSimilarity",
        currentText: `${topic.title} ${topic.channel}`,
        candidates: toCompute,
        endpoint: settings.ollamaEndpoint,
        model: settings.ollamaModel,
      });
      if (res && res.ok && res.similarities) {
        for (const [text, sim] of Object.entries(res.similarities)) aiSimCache.set(text, sim);
      } else {
        return applyRelatedLocal(topic);
      }
    } catch (e) {
      return applyRelatedLocal(topic);
    }
  }

  // Score EVERY item. Anything we couldn't score (no title / not yet embedded /
  // below threshold) stays hidden — zero noise is ever revealed.
  let hidden = 0;
  for (const { item, info } of entries) {
    const sim = info.title ? aiSimCache.get(info.title) : undefined;
    if (typeof sim === "number" && sim >= settings.aiThreshold) {
      showItem(item);
      addBadge(item, `${Math.round(sim * 100)}% match`, sim);
    } else {
      hideItem(item);
      hidden++;
    }
  }
  return { total: items.length, hidden };
}

let relatedStats = { total: 0, hidden: 0 };

async function runRelated() {
  if (!location.pathname.startsWith("/watch")) return;
  if (!isActive("related")) {
    clearRelatedAll();
    relatedStats = { total: 0, hidden: 0 };
    return;
  }
  // Active: hide the whole column up front so the unfiltered feed never flashes,
  // even while we're still resolving the topic / computing embeddings.
  setRelatedGate(true);
  const topic = getCurrentVideoTopic();
  if (!topic.ready) return;
  // Any legacy embedding value ("openai"/"ai") falls back to keyword matching.
  const usesEmbeddings = settings.relatedMode === "ollama";
  relatedStats = usesEmbeddings ? await applyRelatedAI(topic) : applyRelatedLocal(topic);
}

// ============================================================
// Feature 2: Shorts remover
// ============================================================

const SHORTS_HIDDEN = "tv-hidden-shorts";

const SHORTS_CONTAINER_SELECTORS = [
  "ytd-reel-shelf-renderer",
  "ytd-rich-shelf-renderer[is-shorts]",
  "grid-shelf-view-model",
  "ytm-shorts-lockup-view-model",
];

function hideEl(el) {
  if (el && !el.classList.contains(SHORTS_HIDDEN)) el.classList.add(SHORTS_HIDDEN);
}

function runShorts() {
  if (!isActive("shorts")) {
    document.querySelectorAll("." + SHORTS_HIDDEN).forEach((el) => el.classList.remove(SHORTS_HIDDEN));
    return;
  }

  // Redirect a /shorts/<id> page to the normal watch page.
  if (settings.redirectShorts && location.pathname.startsWith("/shorts/")) {
    const id = location.pathname.split("/")[2];
    if (id) {
      location.replace(`https://www.youtube.com/watch?v=${id}`);
      return;
    }
  }

  // Dedicated shorts shelves / lockups.
  document.querySelectorAll(SHORTS_CONTAINER_SELECTORS.join(",")).forEach((el) => {
    const section = el.closest("ytd-rich-section-renderer") || el;
    hideEl(section);
  });

  // Any thumbnail/anchor pointing at /shorts/ — hide its enclosing card.
  const cardSelectors =
    "ytd-video-renderer, ytd-grid-video-renderer, ytd-rich-item-renderer, ytd-compact-video-renderer, yt-lockup-view-model";
  document.querySelectorAll('a[href^="/shorts/"]').forEach((a) => {
    const card = a.closest(cardSelectors);
    if (card) hideEl(card);
  });

  // Shorts entries in the left guide + mini guide + mobile pivot bar.
  document
    .querySelectorAll(
      'ytd-guide-entry-renderer a[title="Shorts"], ytd-mini-guide-entry-renderer[aria-label="Shorts"], a[title="Shorts"]'
    )
    .forEach((el) => {
      const entry =
        el.closest("ytd-guide-entry-renderer") ||
        el.closest("ytd-mini-guide-entry-renderer") ||
        el;
      hideEl(entry);
    });
}

// ============================================================
// Preference: Watch Later on top of the sidebar, Home hidden
// ============================================================

function runSidebar() {
  const on = settings.watchLaterOnTop;
  document.documentElement.classList.toggle("tv-hide-home", on);
  if (!on) return;

  // Move the "Watch later" guide entry to the top of the first section.
  const wlLink = document.querySelector(
    'ytd-guide-renderer a#endpoint[href^="/playlist?list=WL"]'
  );
  if (wlLink) {
    const entry = wlLink.closest("ytd-guide-entry-renderer");
    const firstItems = document.querySelector(
      "ytd-guide-renderer ytd-guide-section-renderer #items"
    );
    // Guard: only move when not already first (prevents observer loop).
    if (entry && firstItems && firstItems.firstElementChild !== entry) {
      entry.dataset.tvWatchLater = "1";
      firstItems.insertBefore(entry, firstItems.firstElementChild);
    }
  }
}

// ============================================================
// Feature: inject Watch Later videos into the watch sidebar
// ============================================================

const WL_BLOCK_ID = "tv-wl-block";
const WL_TTL = 10 * 60 * 1000; // refetch Watch Later at most every 10 min
let wlCache = { items: [], ts: 0 };
let wlInjecting = false;

// Extract the first balanced JSON object that follows `marker` in `text`.
function extractJsonAfter(text, marker) {
  const start = text.indexOf(marker);
  if (start === -1) return null;
  let i = text.indexOf("{", start);
  if (i === -1) return null;
  const begin = i;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(begin, i + 1));
        } catch (e) {
          return null;
        }
      }
    }
  }
  return null;
}

function collectByKey(obj, key, out) {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    for (const v of obj) collectByKey(v, key, out);
    return;
  }
  for (const k in obj) {
    if (k === key) out.push(obj[k]);
    else collectByKey(obj[k], key, out);
  }
}

function parseWatchLater(html) {
  const data = extractJsonAfter(html, "ytInitialData");
  if (!data) return [];
  const renderers = [];
  collectByKey(data, "playlistVideoRenderer", renderers);
  const items = [];
  const seen = new Set();
  for (const r of renderers) {
    const id = r.videoId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const title =
      (r.title && (r.title.simpleText || (r.title.runs && r.title.runs[0] && r.title.runs[0].text))) || "";
    const channel =
      (r.shortBylineText &&
        r.shortBylineText.runs &&
        r.shortBylineText.runs[0] &&
        r.shortBylineText.runs[0].text) ||
      "";
    const length = (r.lengthText && r.lengthText.simpleText) || "";
    items.push({ id, title, channel, length });
  }
  return items;
}

async function getWatchLater() {
  if (wlCache.items.length && Date.now() - wlCache.ts < WL_TTL) return wlCache.items;
  try {
    const res = await fetch("https://www.youtube.com/playlist?list=WL", { credentials: "include" });
    const html = await res.text();
    const items = parseWatchLater(html);
    if (items.length) wlCache = { items, ts: Date.now() };
    return items;
  } catch (e) {
    return wlCache.items;
  }
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function removeWatchLaterBlock() {
  const el = document.getElementById(WL_BLOCK_ID);
  if (el) el.remove();
}

function buildWatchLaterCard(item) {
  const a = document.createElement("a");
  a.className = "tv-wl-card";
  a.href = `/watch?v=${item.id}`;
  a.innerHTML = `
    <div class="tv-wl-thumb">
      <img src="https://i.ytimg.com/vi/${item.id}/mqdefault.jpg" alt="" loading="lazy" />
      ${item.length ? `<span class="tv-wl-len">${item.length}</span>` : ""}
    </div>
    <div class="tv-wl-meta">
      <div class="tv-wl-title"></div>
      <div class="tv-wl-channel"></div>
    </div>`;
  a.querySelector(".tv-wl-title").textContent = item.title;
  a.querySelector(".tv-wl-channel").textContent = item.channel;
  return a;
}

async function runWatchLaterSidebar() {
  if (!settings.watchLaterInSidebar || !location.pathname.startsWith("/watch")) {
    removeWatchLaterBlock();
    return;
  }
  const container = getSecondaryContainer();
  if (!container) return;
  if (document.getElementById(WL_BLOCK_ID) || wlInjecting) return;

  wlInjecting = true;
  try {
    const items = await getWatchLater();
    if (!items.length) return;
    // Avoid recommending the video currently playing.
    const currentId = new URLSearchParams(location.search).get("v");
    const pool = items.filter((it) => it.id !== currentId);
    const pick = shuffle(pool).slice(0, Math.max(1, settings.watchLaterCount || 4));
    if (!pick.length) return;
    if (document.getElementById(WL_BLOCK_ID)) return; // double-check after await

    const block = document.createElement("div");
    block.id = WL_BLOCK_ID;
    const header = document.createElement("div");
    header.className = "tv-wl-header";
    header.innerHTML = `<span>From your Watch Later</span>`;
    block.appendChild(header);
    for (const it of pick) block.appendChild(buildWatchLaterCard(it));

    container.insertBefore(block, container.firstChild);
  } finally {
    wlInjecting = false;
  }
}

// ============================================================
// Shield 3: hide the homepage recommendation feed
// ============================================================

function runHomeFeed() {
  // The CSS rule is scoped to the home browse page, so toggling the class
  // globally is safe — it only takes effect on the home feed.
  document.documentElement.classList.toggle("tv-hide-homefeed", isActive("home"));
}

// ============================================================
// Orchestration
// ============================================================

let running = false;

async function run() {
  if (running) return; // never overlap passes
  running = true;
  try {
    try {
      runHomeFeed();
    } catch (e) {
      /* ignore */
    }
    try {
      runSidebar();
    } catch (e) {
      /* ignore */
    }
    try {
      runShorts();
    } catch (e) {
      /* ignore */
    }
    try {
      await runRelated();
    } catch (e) {
      /* ignore */
    }
    try {
      await runWatchLaterSidebar();
    } catch (e) {
      /* ignore */
    }
  } finally {
    running = false;
  }
}

// Throttled scheduler: YouTube fires DOM mutations almost continuously, so we
// coalesce them and run at most once per MIN_GAP. This keeps CPU usage low.
const MIN_GAP = 1200;
let runTimer = null;
let lastRunTs = 0;

function scheduleRun(delay = 400) {
  if (runTimer) return; // a run is already queued; it will pick up latest DOM
  const sinceLast = Date.now() - lastRunTs;
  const wait = Math.max(delay, MIN_GAP - sinceLast, 0);
  runTimer = setTimeout(async () => {
    runTimer = null;
    lastRunTs = Date.now();
    await run();
  }, wait);
}

// The observer callback stays trivial — all heavy work is throttled in run().
const observer = new MutationObserver(() => scheduleRun());
function startObserving() {
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

window.addEventListener("yt-navigate-finish", () => {
  aiSimCache = new Map();
  aiCurrentKey = "";
  // Immediately gate the new page (before the throttled run) so the incoming
  // video's raw recommendations never flash while we re-classify.
  clearReveals();
  setRelatedGate(location.pathname.startsWith("/watch") && isActive("related"));
  removeWatchLaterBlock(); // refresh the Watch Later picks for the new video
  scheduleRun(500);
});

// Light safety poll so snoozes auto-expire and re-enable within ~10s. This is a
// single cheap pass, unlike the mutation-driven runs.
setInterval(() => scheduleRun(0), 10000);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  let touched = false;
  for (const key of Object.keys(changes)) {
    if (key in settings) {
      settings[key] = changes[key].newValue;
      touched = true;
    }
  }
  if (touched) {
    // Drop only the reveal marks (not the gate) so items re-hide instantly and
    // get re-classified — no flash of unfiltered videos while re-running.
    clearReveals();
    scheduleRun(30);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "getStatus") {
    const now = Date.now();
    sendResponse({
      related: { active: isActive("related"), until: settings.snoozeRelated || 0, disabled: !!settings.disabledRelated },
      shorts: { active: isActive("shorts"), until: settings.snoozeShorts || 0, disabled: !!settings.disabledShorts },
      home: { active: isActive("home"), until: settings.snoozeHome || 0, disabled: !!settings.disabledHome },
      watchLaterOnTop: settings.watchLaterOnTop,
      relatedStats,
      now,
    });
  }
  return true;
});

async function init() {
  // Optimistically hide the home feed on first paint (default = active) so the
  // recommendation wall doesn't flash before settings load.
  if (location.pathname === "/") document.documentElement.classList.add("tv-hide-homefeed");
  // Same idea for the watch-page sidebar: gate it closed immediately so the
  // unfiltered recommendations never render before we've classified them.
  if (location.pathname.startsWith("/watch")) document.documentElement.classList.add("tv-related-active");
  try {
    settings = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  } catch (e) {
    settings = { ...DEFAULTS };
  }
  if (document.documentElement) startObserving();
  scheduleRun(300);
  // Also run once DOM is interactive (we inject at document_start).
  document.addEventListener("DOMContentLoaded", () => scheduleRun(0));
}

init();
