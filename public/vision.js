// public/vision.js — free, no-key in-browser image captioning via transformers.js.
// Loads lazily on first use; bounded by a hard timeout so it can never hang the page.
let _captioner = null, _loading = null;

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((res) => setTimeout(() => res(null), ms))]);
}

async function ensureCaptioner(statusCb) {
  if (_captioner) return _captioner;
  if (_loading) return _loading;
  _loading = (async () => {
    try {
      statusCb && statusCb('Loading free vision model (first time ~30s)…');
      const mod = await withTimeout(import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.2.1'), 40000);
      if (!mod) { statusCb && statusCb(null); return null; }
      mod.env.allowLocalModels = false; mod.env.useBrowserCache = true;
      const pipe = await withTimeout(
        mod.pipeline('image-to-text', 'Xenova/vit-gpt2-image-captioning', { dtype: 'q8' }), 60000);
      _captioner = pipe;
      return pipe;
    } catch (e) { return null; }
  })();
  return _loading;
}

// Returns a caption string, or null if the model is unavailable (caller falls back).
async function captionImage(imgURL, statusCb) {
  const pipe = await ensureCaptioner(statusCb);
  if (!pipe) return null;
  try {
    statusCb && statusCb('Analysing your photo…');
    const out = await withTimeout(pipe(imgURL), 30000);
    if (!out) return null;
    const txt = Array.isArray(out) ? (out[0] && out[0].generated_text) : out.generated_text;
    return (txt || '').trim() || null;
  } catch (e) { return null; }
}

window.NASVision = { captionImage, sentiment: neuralSentiment };

// Free in-browser sentiment via transformers.js (distilbert sst-2). Optional enhancement.
let _sent = null, _sentLoading = null;
async function ensureSent(cb) {
  if (_sent) return _sent;
  if (_sentLoading) return _sentLoading;
  _sentLoading = (async () => {
    try {
      cb && cb('Loading free sentiment model…');
      const mod = await withTimeout(import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.2.1'), 40000);
      if (!mod) return null;
      mod.env.allowLocalModels = false; mod.env.useBrowserCache = true;
      _sent = await withTimeout(mod.pipeline('sentiment-analysis', 'Xenova/distilbert-base-uncased-finetuned-sst-2-english', { dtype: 'q8' }), 60000);
      return _sent;
    } catch (e) { return null; }
  })();
  return _sentLoading;
}
async function neuralSentiment(reviews, cb) {
  const pipe = await ensureSent(cb);
  if (!pipe) return null;
  try {
    let agree = 0;
    for (const r of reviews) {
      const out = await withTimeout(pipe(String(r).slice(0, 400)), 15000);
      if (out && out[0]) agree++;
    }
    return { agree, total: reviews.length };
  } catch (e) { return null; }
}
