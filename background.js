/*
 * Background service worker.
 *
 * Used by the semantic matching modes for the "Related videos only" shield.
 * It turns the current video text + candidate recommendation titles into
 * embeddings, then returns cosine similarities. Two providers:
 *   - openai: OpenAI embeddings API (needs an API key)
 *   - ollama: a local Ollama server (private, free, runs on your machine)
 * Network calls live here so credentials/localhost access stay out of the page.
 */

const OPENAI_URL = "https://api.openai.com/v1/embeddings";
const OPENAI_MODEL = "text-embedding-3-small";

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

async function embedOpenAI(texts, apiKey) {
  const res = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: OPENAI_MODEL, input: texts }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`OpenAI ${res.status}: ${detail.slice(0, 200)}`);
  }
  const json = await res.json();
  return json.data.map((d) => d.embedding);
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

async function computeSimilarity({ provider, currentText, candidates, apiKey, endpoint, model }) {
  const inputs = [currentText, ...candidates];
  let embeddings;
  if (provider === "ollama") {
    embeddings = await embedOllama(inputs, endpoint, model);
  } else {
    if (!apiKey) return { ok: false, error: "No OpenAI API key set" };
    embeddings = await embedOpenAI(inputs, apiKey);
  }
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
