const HOLD_MS = 2000; // press-and-hold duration to turn a shield off (friction)
const SNOOZE_KEYS = {
  related: "snoozeRelated",
  shorts: "snoozeShorts",
  home: "snoozeHome",
};

let selectedMinutes = 5;
let status = null; // { related:{until}, shorts:{until} }

// ---------- duration segmented control ----------
const segment = document.getElementById("durationSegment");
segment.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-min]");
  if (!btn) return;
  selectedMinutes = parseInt(btn.dataset.min, 10);
  segment.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
});

// ---------- Watch Later toggles (plain) ----------
const wlToggle = document.getElementById("watchLaterOnTop");
wlToggle.addEventListener("change", () => {
  chrome.storage.sync.set({ watchLaterOnTop: wlToggle.checked });
});
const wlSidebarToggle = document.getElementById("watchLaterInSidebar");
wlSidebarToggle.addEventListener("change", () => {
  chrome.storage.sync.set({ watchLaterInSidebar: wlSidebarToggle.checked });
});

// ---------- status ----------
async function fetchStatus() {
  const s = await chrome.storage.sync.get([
    "snoozeRelated",
    "snoozeShorts",
    "snoozeHome",
    "disabledRelated",
    "disabledShorts",
    "disabledHome",
    "watchLaterOnTop",
    "watchLaterInSidebar",
  ]);
  status = {
    related: { until: s.snoozeRelated || 0, disabled: !!s.disabledRelated },
    shorts: { until: s.snoozeShorts || 0, disabled: !!s.disabledShorts },
    home: { until: s.snoozeHome || 0, disabled: !!s.disabledHome },
  };
  wlToggle.checked = s.watchLaterOnTop !== false; // default on
  wlSidebarToggle.checked = s.watchLaterInSidebar !== false; // default on
}

const DISABLED_KEYS = {
  related: "disabledRelated",
  shorts: "disabledShorts",
  home: "disabledHome",
};

async function setSnooze(feature, until) {
  await chrome.storage.sync.set({ [SNOOZE_KEYS[feature]]: until });
  await fetchStatus();
  render();
}

async function reEnable(feature) {
  await chrome.storage.sync.set({ [DISABLED_KEYS[feature]]: false, [SNOOZE_KEYS[feature]]: 0 });
  await fetchStatus();
  render();
}

// ---------- rendering ----------
function fmt(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function render() {
  const now = Date.now();
  document.querySelectorAll(".tv-row[data-feature]").forEach((row) => {
    const feature = row.dataset.feature;
    const control = row.querySelector(".tv-row-control");
    const info = status[feature];
    const active = now >= info.until;
    control.innerHTML = "";

    if (info.disabled) {
      const statusEl = document.createElement("span");
      statusEl.className = "tv-status off";
      statusEl.innerHTML = `<span class="dot"></span>Disabled`;
      control.appendChild(statusEl);

      const enable = document.createElement("button");
      enable.className = "tv-resume";
      enable.textContent = "Enable";
      enable.addEventListener("click", () => reEnable(feature));
      control.appendChild(enable);
    } else if (active) {
      const statusEl = document.createElement("span");
      statusEl.className = "tv-status on";
      statusEl.innerHTML = `<span class="dot"></span>On`;
      control.appendChild(statusEl);
      control.appendChild(makeHoldButton(feature));
    } else {
      const cd = document.createElement("span");
      cd.className = "tv-countdown";
      cd.textContent = fmt(info.until - now);
      control.appendChild(cd);

      const resume = document.createElement("button");
      resume.className = "tv-resume";
      resume.textContent = "Resume";
      resume.addEventListener("click", () => setSnooze(feature, 0));
      control.appendChild(resume);
    }
  });
}

function makeHoldButton(feature) {
  const btn = document.createElement("button");
  btn.className = "tv-hold";
  btn.innerHTML = `<span class="tv-hold-fill"></span><span class="tv-hold-label">Hold to turn off</span>`;
  const fill = btn.querySelector(".tv-hold-fill");

  let rafId = null;
  let startTs = 0;

  function tick(ts) {
    if (!startTs) startTs = ts;
    const pct = Math.min(1, (ts - startTs) / HOLD_MS);
    fill.style.width = pct * 100 + "%";
    if (pct >= 1) {
      finish();
      return;
    }
    rafId = requestAnimationFrame(tick);
  }

  function start(e) {
    e.preventDefault();
    btn.classList.add("holding");
    startTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function cancel() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    btn.classList.remove("holding");
    fill.style.transition = "width 0.2s";
    fill.style.width = "0%";
    setTimeout(() => (fill.style.transition = ""), 220);
  }

  function finish() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    setSnooze(feature, Date.now() + selectedMinutes * 60 * 1000);
  }

  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", cancel);
  btn.addEventListener("pointerleave", cancel);
  btn.addEventListener("pointercancel", cancel);
  return btn;
}

document.getElementById("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

// Live countdown refresh.
setInterval(() => {
  if (!status) return;
  const now = Date.now();
  let anyExpired = false;
  document.querySelectorAll(".tv-row[data-feature]").forEach((row) => {
    const info = status[row.dataset.feature];
    const cd = row.querySelector(".tv-countdown");
    if (cd) {
      if (now >= info.until) anyExpired = true;
      else cd.textContent = fmt(info.until - now);
    }
  });
  if (anyExpired) render();
}, 500);

(async function init() {
  await fetchStatus();
  render();
})();
