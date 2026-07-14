/*
 * Background service worker.
 *
 * Powers the semantic "Related videos only" matching mode. It turns the current
 * video's text + candidate recommendation titles into embeddings using a LOCAL
 * Ollama server, then returns cosine similarities.
 *
 * Everything runs on the user's own machine: the only network call is to the
 * local Ollama endpoint (default http://localhost:11434). Nothing is ever sent
 * to TunnelVision or any third-party server. Network access lives here so the
 * page/content script never needs cross-origin permissions.
 */

function cosine(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

async function embedOllama(texts, endpoint, model) {
  const base = (endpoint || "http://localhost:11434").replace(/\/+$/, "");
  const res = await fetch(`${base}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: model || "nomic-embed-text", input: texts }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Ollama ${res.status}: ${detail.slice(0, 200)}`);
  }
  const json = await res.json();
  // /api/embed returns { embeddings: [[...], ...] }
  if (!json.embeddings || !json.embeddings.length) {
    throw new Error("Ollama returned no embeddings (is the model pulled?)");
  }
  return json.embeddings;
}

async function computeSimilarity({ currentText, candidates, endpoint, model }) {
  const inputs = [currentText, ...candidates];
  const embeddings = await embedOllama(inputs, endpoint, model);
  const base = embeddings[0];
  const similarities = {};
  candidates.forEach((text, i) => {
    similarities[text] = cosine(base, embeddings[i + 1]);
  });
  return { ok: true, similarities };
}

async function testOllama({ endpoint, model }) {
  const t0 = Date.now();
  const embeddings = await embedOllama(["tunnelvision connection test"], endpoint, model);
  return { ok: true, dim: embeddings[0] ? embeddings[0].length : 0, ms: Date.now() - t0 };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "computeSimilarity") {
    computeSimilarity(msg)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) }));
    return true; // async response
  }
  if (msg && msg.type === "testOllama") {
    testOllama(msg)
      .then((result) => sendResponse(result))
      .catch((err) => sendResponse({ ok: false, error: String(err && err.message ? err.message : err) }));
    return true;
  }
  return false;
});

// On first install, open the settings page so new users see the (optional)
// AI-mode setup guide. Keyword mode already works with zero setup.
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.runtime.openOptionsPage();
  }
});
