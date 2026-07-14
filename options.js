const DEFAULTS = {
  relatedMode: "local",
  minSharedKeywords: 1,
  keepSameChannel: true,
  showBadges: true,
  aiThreshold: 0.75,
  ollamaEndpoint: "http://localhost:11434",
  ollamaModel: "nomic-embed-text",
  redirectShorts: true,
};

const SHIELDS = [
  { key: "related", name: "Related videos only" },
  { key: "shorts", name: "Remove Shorts" },
  { key: "home", name: "Hide home feed" },
];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const snoozeKey = (k) => "snooze" + cap(k);
const disabledKey = (k) => "disabled" + cap(k);

const els = {
  relatedMode: document.getElementById("relatedMode"),
  modeHint: document.getElementById("modeHint"),
  minSharedKeywords: document.getElementById("minSharedKeywords"),
  minSharedVal: document.getElementById("minSharedVal"),
  keepSameChannel: document.getElementById("keepSameChannel"),
  showBadges: document.getElementById("showBadges"),
  aiThreshold: document.getElementById("aiThreshold"),
  aiThresholdVal: document.getElementById("aiThresholdVal"),
  ollamaEndpoint: document.getElementById("ollamaEndpoint"),
  ollamaModel: document.getElementById("ollamaModel"),
  redirectShorts: document.getElementById("redirectShorts"),
  localCard: document.getElementById("localCard"),
  ollamaCard: document.getElementById("ollamaCard"),
  ollamaSetupCard: document.getElementById("ollamaSetupCard"),
  thresholdCard: document.getElementById("thresholdCard"),
  dangerCard: document.getElementById("dangerCard"),
  saved: document.getElementById("saved"),
};

const MODE_HINTS = {
  local: "Lightest option: compares the words in titles, tags and channel names. Instant, no background compute, fully private.",
  ollama: "Ranks each recommendation by meaning using a model running locally via Ollama, and shows a match %. Private and free, but runs an LLM on your machine (uses CPU/GPU and can make a laptop warm/laggy). Falls back to keywords if Ollama isn't reachable.",
};

function reflectMode() {
  const mode = els.relatedMode.value;
  const embed = mode === "ollama";
  els.localCard.style.display = mode === "local" ? "" : "none";
  els.ollamaCard.style.display = embed ? "" : "none";
  els.ollamaSetupCard.style.display = embed ? "" : "none";
  els.thresholdCard.style.display = embed ? "" : "none";
  els.modeHint.textContent = MODE_HINTS[mode] || "";
}

// A ready-to-paste prompt: works whether pasted into an agent that can run
// commands (Cursor) or a chat assistant that just gives instructions.
const AI_SETUP_PROMPT = `I'm setting up a Chrome extension called "TunnelVision for YouTube" that ranks video recommendations using a local AI model. It needs Ollama running on my computer with the "nomic-embed-text" embedding model. Please set this up for me.

What needs to be true when you're done:
1. Ollama is installed (download: https://ollama.com/download).
2. The Ollama server is running and reachable at http://localhost:11434.
3. The embedding model is pulled by running: ollama pull nomic-embed-text
4. This test returns a JSON array of numbers (an embedding):
   curl http://localhost:11434/api/embed -d '{"model":"nomic-embed-text","input":"hello"}'

If you can run terminal commands on my machine, please just do all of the above for me, detect my operating system, and tell me when it's finished. If you can't run commands, give me the exact copy-paste commands for my OS (ask me if you're unsure whether I'm on macOS, Windows, or Linux) and help me troubleshoot any errors. Keep it as simple as possible.`;

async function copyText(text, resultEl, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    resultEl.style.color = "var(--tv-green)";
    resultEl.textContent = okMsg;
  } catch (e) {
    resultEl.style.color = "var(--tv-red)";
    resultEl.textContent = "Copy failed — select the text manually.";
  }
  setTimeout(() => { resultEl.textContent = ""; }, 4000);
}

document.getElementById("copyAiPrompt").addEventListener("click", () => {
  copyText(AI_SETUP_PROMPT, document.getElementById("copyAiResult"), "Copied — paste it into your AI.");
});
document.getElementById("copyPull").addEventListener("click", (e) => {
  copyText("ollama pull nomic-embed-text", document.getElementById("copyAiResult"), "Command copied.");
});

// ---------- generic settings (Save button) ----------
async function loadSettings() {
  const s = await chrome.storage.sync.get(DEFAULTS);
  // Legacy OpenAI values are no longer offered; fall back to keyword mode.
  els.relatedMode.value = s.relatedMode === "ollama" ? "ollama" : "local";
  els.minSharedKeywords.value = s.minSharedKeywords;
  els.minSharedVal.textContent = s.minSharedKeywords;
  els.keepSameChannel.checked = s.keepSameChannel;
  els.showBadges.checked = s.showBadges;
  els.aiThreshold.value = s.aiThreshold;
  els.aiThresholdVal.textContent = Number(s.aiThreshold).toFixed(2);
  els.ollamaEndpoint.value = s.ollamaEndpoint || "";
  els.ollamaModel.value = s.ollamaModel || "";
  els.redirectShorts.checked = s.redirectShorts;
  reflectMode();
}

els.minSharedKeywords.addEventListener("input", () => {
  els.minSharedVal.textContent = els.minSharedKeywords.value;
});
els.aiThreshold.addEventListener("input", () => {
  els.aiThresholdVal.textContent = Number(els.aiThreshold.value).toFixed(2);
});
els.relatedMode.addEventListener("change", reflectMode);

// ---------- Ollama connection test ----------
document.getElementById("testOllama").addEventListener("click", async () => {
  const result = document.getElementById("ollamaTestResult");
  result.style.color = "";
  result.textContent = "Checking…";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "testOllama",
      endpoint: els.ollamaEndpoint.value.trim() || "http://localhost:11434",
      model: els.ollamaModel.value.trim() || "nomic-embed-text",
    });
    if (res && res.ok) {
      result.style.color = "var(--tv-green)";
      result.textContent = `Connected · ${res.dim}-dim · ${res.ms}ms`;
    } else {
      result.style.color = "var(--tv-red)";
      result.textContent = (res && res.error) || "Failed";
    }
  } catch (e) {
    result.style.color = "var(--tv-red)";
    result.textContent = String(e && e.message ? e.message : e);
  }
});

document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.sync.set({
    relatedMode: els.relatedMode.value,
    minSharedKeywords: parseInt(els.minSharedKeywords.value, 10),
    keepSameChannel: els.keepSameChannel.checked,
    showBadges: els.showBadges.checked,
    aiThreshold: parseFloat(els.aiThreshold.value),
    ollamaEndpoint: els.ollamaEndpoint.value.trim() || "http://localhost:11434",
    ollamaModel: els.ollamaModel.value.trim() || "nomic-embed-text",
    redirectShorts: els.redirectShorts.checked,
  });
  els.saved.style.opacity = "1";
  setTimeout(() => (els.saved.style.opacity = "0"), 1500);
});

// ---------- danger zone: full disable with escalating friction ----------
// stage per shield: 0 idle, 1 nudge (long pause), 2 type-to-confirm
const stage = {};

function phraseFor(shield) {
  return `disable ${shield.name.toLowerCase()}`;
}

async function renderDanger() {
  const keys = [];
  SHIELDS.forEach((s) => keys.push(snoozeKey(s.key), disabledKey(s.key)));
  const store = await chrome.storage.sync.get(keys);
  const now = Date.now();

  els.dangerCard.innerHTML = "";
  SHIELDS.forEach((shield) => {
    const disabled = !!store[disabledKey(shield.key)];
    const until = store[snoozeKey(shield.key)] || 0;
    const paused = !disabled && until > now;
    const st = stage[shield.key] || 0;

    const row = document.createElement("div");
    row.className = "row";

    const main = document.createElement("div");
    let stateCls = "on";
    let stateTxt = "On";
    if (disabled) { stateCls = "disabled"; stateTxt = "Disabled"; }
    else if (paused) { stateCls = "paused"; stateTxt = "Paused"; }
    main.innerHTML = `<div class="label">${shield.name}</div>
      <div class="hint"><span class="state ${stateCls}"><span class="dot"></span>${stateTxt}</span></div>`;

    const actions = document.createElement("div");
    if (disabled) {
      const enable = document.createElement("button");
      enable.className = "btn btn-accent";
      enable.textContent = "Re-enable";
      enable.addEventListener("click", async () => {
        await chrome.storage.sync.set({ [disabledKey(shield.key)]: false, [snoozeKey(shield.key)]: 0 });
        stage[shield.key] = 0;
        renderDanger();
      });
      actions.appendChild(enable);
    } else {
      const disableBtn = document.createElement("button");
      disableBtn.className = "btn btn-quiet";
      disableBtn.textContent = "Disable…";
      disableBtn.addEventListener("click", () => {
        stage[shield.key] = 1;
        renderDanger();
      });
      actions.appendChild(disableBtn);
    }

    row.appendChild(main);
    row.appendChild(actions);
    els.dangerCard.appendChild(row);

    // Escalation panel below the row
    if (!disabled && st >= 1) {
      els.dangerCard.appendChild(buildEscalation(shield, st));
    }
  });
}

function buildEscalation(shield, st) {
  const panel = document.createElement("div");
  panel.className = "confirm-panel";

  if (st === 1) {
    panel.innerHTML = `
      <p>A long pause is almost always enough — and it comes back on by itself. Try one of these instead:</p>
      <div class="pause-btns">
        <button class="btn btn-quiet" data-min="120">Pause 2 hours</button>
        <button class="btn btn-quiet" data-min="480">Pause 8 hours</button>
        <button class="btn btn-quiet" data-min="1440">Pause 24 hours</button>
      </div>
      <button class="btn-link" data-go>I understand — disable it permanently anyway</button>
    `;
    panel.querySelectorAll("button[data-min]").forEach((b) => {
      b.addEventListener("click", async () => {
        const until = Date.now() + parseInt(b.dataset.min, 10) * 60 * 1000;
        await chrome.storage.sync.set({ [snoozeKey(shield.key)]: until });
        stage[shield.key] = 0;
        renderDanger();
      });
    });
    panel.querySelector("[data-go]").addEventListener("click", () => {
      stage[shield.key] = 2;
      renderDanger();
    });
  } else if (st === 2) {
    const phrase = phraseFor(shield);
    panel.innerHTML = `
      <p>This turns the shield off for good — it will <strong>not</strong> come back on its own.
      To confirm, type <span class="phrase">${phrase}</span> below.</p>
      <div class="confirm-row">
        <input type="text" placeholder="${phrase}" autocomplete="off" spellcheck="false" />
        <button class="btn btn-danger" disabled>Disable</button>
        <button class="btn btn-quiet" data-cancel>Cancel</button>
      </div>
    `;
    const input = panel.querySelector("input");
    const confirm = panel.querySelector(".btn-danger");
    input.addEventListener("input", () => {
      confirm.disabled = input.value.trim().toLowerCase() !== phrase;
    });
    confirm.addEventListener("click", async () => {
      if (input.value.trim().toLowerCase() !== phrase) return;
      await chrome.storage.sync.set({ [disabledKey(shield.key)]: true });
      stage[shield.key] = 0;
      renderDanger();
    });
    panel.querySelector("[data-cancel]").addEventListener("click", () => {
      stage[shield.key] = 0;
      renderDanger();
    });
    setTimeout(() => input.focus(), 30);
  }
  return panel;
}

// Keep danger states fresh if changed elsewhere (e.g. popup).
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  const relevant = Object.keys(changes).some((k) => /^(snooze|disabled)/.test(k));
  if (relevant) renderDanger();
});

loadSettings();
renderDanger();
