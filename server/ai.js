// server/ai.js — Free, no-key AI engine for NAS Studio.
// All generators are input-driven (never canned): they read the product's
// name/category/keywords/audience and compose fresh output every time.
// Optional free-LLM chain (OpenRouter/HF) auto-activates ONLY if a key env exists.
const https = require('https');

// ---------- optional free LLM chain (strictly optional, no hard dependency) ----------
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || '';
const HF_KEY = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '';
const FREE_OR_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemma-4-31b-it:free',
  'qwen/qwen3-next-80b-a3b-instruct:free',
  'meta-llama/llama-3.2-3b-instruct:free',
  'tencent/hy3:free'
];

function postJSON(host, path, headers, body, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = https.request({ host, path, method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }, headers) },
      (res) => { let b = ''; res.on('data', c => b += c); res.on('end', () => {
        try { resolve({ status: res.statusCode, json: JSON.parse(b) }); }
        catch (e) { resolve({ status: res.statusCode, json: null, raw: b }); } }); });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => { req.destroy(new Error('TIMEOUT')); });
    req.write(data); req.end();
  });
}

async function llmChain(system, user) {
  if (OPENROUTER_KEY) {
    for (const model of FREE_OR_MODELS) {
      try {
        const r = await postJSON('openrouter.ai', '/api/v1/chat/completions',
          { Authorization: 'Bearer ' + OPENROUTER_KEY },
          { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 700 });
        const txt = r.json && r.json.choices && r.json.choices[0] && r.json.choices[0].message && r.json.choices[0].message.content;
        if (txt) return { text: txt, engine: 'openrouter:' + model };
      } catch (e) { /* next */ }
    }
  }
  if (HF_KEY) {
    const models = ['mistralai/Mistral-7B-Instruct-v0.3', 'google/gemma-2-2b-it'];
    for (const m of models) {
      try {
        const r = await postJSON('api-inference.huggingface.co', '/models/' + m,
          { Authorization: 'Bearer ' + HF_KEY },
          { inputs: '<s>[INST] ' + system + '\n\n' + user + ' [/INST]', parameters: { max_new_tokens: 600 } });
        const txt = Array.isArray(r.json) && r.json[0] && r.json[0].generated_text;
        if (txt) return { text: txt, engine: 'hf:' + m };
      } catch (e) { /* next */ }
    }
  }
  return null; // fall through to deterministic on-device generator
}

function engineStatus() {
  return {
    onDeviceGenerator: true,
    browserVision: true,        // transformers.js image captioning runs in the browser
    openRouterKey: !!OPENROUTER_KEY,
    huggingFaceKey: !!HF_KEY,
    freeModels: OPENROUTER_KEY ? FREE_OR_MODELS : [],
    mode: (OPENROUTER_KEY || HF_KEY) ? 'free-llm+on-device' : 'on-device'
  };
}

// ---------- deterministic on-device generators (always work, input-driven) ----------
const TONES = {
  bold: ['Unstoppable', 'Own it', 'No excuses', 'Level up'],
  warm: ['Made with love', 'For you', 'Feel at home', 'Crafted with care'],
  playful: ['Treat yourself', 'Say hello to', 'Meet your new favourite', 'Grab yours'],
  premium: ['Elevate', 'The art of', 'Refined', 'Timeless']
};
const BENEFIT_WORDS = {
  fitness: ['stronger', 'energised', 'confident', 'transformed'],
  jewellery: ['radiant', 'elegant', 'one-of-a-kind', 'unforgettable'],
  apparel: ['stylish', 'comfortable', 'bold', 'effortless'],
  course: ['skilled', 'certified', 'ahead', 'empowered'],
  food: ['delicious', 'wholesome', 'fresh', 'irresistible'],
  decor: ['cosy', 'beautiful', 'inspired', 'transformed'],
  service: ['taken care of', 'stress-free', 'delighted', 'supported'],
  default: ['happy', 'satisfied', 'inspired', 'delighted']
};

function pick(arr, seed) { return arr[Math.abs(seed) % arr.length]; }
function hash(s) { let h = 0; for (let i = 0; i < (s || '').length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return h; }
function catKey(cat) {
  const c = (cat || '').toLowerCase();
  if (/fit|gym|yoga|train|dance/.test(c)) return 'fitness';
  if (/jewel|ring|neck|earr/.test(c)) return 'jewellery';
  if (/cloth|apparel|wear|shirt|dress|fashion/.test(c)) return 'apparel';
  if (/course|class|lesson|coach|session|template|ebook|challenge/.test(c)) return 'course';
  if (/food|cake|bake|snack|drink|coffee|tea/.test(c)) return 'food';
  if (/decor|home|art|candle|craft/.test(c)) return 'decor';
  if (/service|consult|clean|repair|photo/.test(c)) return 'service';
  return 'default';
}

// 1) STOREFRONT: photo caption + name + category -> full store page copy
function buildStore(input) {
  const { name = 'My Product', category = '', caption = '', price = '', audience = '', tone = 'warm' } = input;
  const ck = catKey(category || caption);
  const seed = hash(name + category + caption);
  const benefits = BENEFIT_WORDS[ck] || BENEFIT_WORDS.default;
  const toneWords = TONES[tone] || TONES.warm;
  const STOP = new Set(['a','an','the','with','and','of','for','to','in','on','is','it','this','that','your','you','my']);
  const kw = (caption || category || name).toLowerCase().split(/[,\s]+/)
    .filter(w => w && w.length > 2 && !STOP.has(w)).slice(0, 6);
  const headline = pick(toneWords, seed) + ' — ' + name;
  const sub = 'A ' + (category || 'unique offer') + (audience ? ' made for ' + audience : '') +
    '. Feel ' + pick(benefits, seed) + ' from day one.';
  const desc = name + ' is ' + (caption ? caption.toLowerCase() : ('a standout ' + (category || 'product'))) +
    '. Every detail is designed to leave you ' + pick(benefits, seed + 1) + ' and ' + pick(benefits, seed + 2) +
    '. Whether you\'re ' + (audience || 'just getting started') + ' or a returning fan, this is built for you.';
  const bullets = [
    'Instantly ' + pick(benefits, seed) + ' with ' + name,
    (kw[0] ? ('Real ' + kw[0] + '-grade quality') : 'Premium quality, honestly priced'),
    'Loved by a growing community',
    (price ? ('Only ' + price + ' — no hidden fees') : 'Fair, transparent pricing')
  ];
  const cta = pick(['Get yours now', 'Start today', 'Claim your spot', 'Buy now — 0% fees'], seed);
  const seo = {
    title: name + ' | ' + (category || 'Shop') + ' online',
    description: sub.slice(0, 155),
    keywords: kw.concat([category, ck]).filter(Boolean)
  };
  return { headline, sub, description: desc, bullets, cta, seo, category: category || ck, palette: paletteFor(ck) };
}

function paletteFor(ck) {
  const p = {
    fitness: ['#ff5722', '#1a1a2e'], jewellery: ['#c9a227', '#1b1b2f'],
    apparel: ['#e84393', '#2d3436'], course: ['#0984e3', '#0c1e33'],
    food: ['#e17055', '#2d1b12'], decor: ['#00b894', '#12291f'],
    service: ['#6c5ce7', '#1a1633'], default: ['#6C5CE7', '#141428']
  };
  return p[ck] || p.default;
}

// 2) MAGIC ADS: multiple platform-ready ad variants
function buildAds(input) {
  const { name = 'My Product', category = '', audience = '', goal = 'sales', caption = '' } = input;
  const ck = catKey(category || caption);
  const benefits = BENEFIT_WORDS[ck] || BENEFIT_WORDS.default;
  const seed = hash(name + audience + goal);
  const hooks = [
    'Stop scrolling. ' + name + ' is what you\'ve been waiting for.',
    (audience ? ('Attention ' + audience + '!') : 'Ready to feel ' + pick(benefits, seed) + '?') + ' ' + name + ' is here.',
    'This is why everyone\'s talking about ' + name + '.',
    'Imagine feeling ' + pick(benefits, seed + 1) + ' every single day.'
  ];
  const platforms = ['Instagram', 'Facebook', 'TikTok', 'Google'];
  const ads = platforms.map((pf, i) => ({
    platform: pf,
    primaryText: pick(hooks, seed + i) + ' ' +
      (goal === 'leads' ? 'Sign up free today.' : goal === 'awareness' ? 'Discover the story.' : 'Shop now with 0% fees.'),
    headline: pick(TONES.playful, seed + i) + ' ' + name,
    description: 'Trusted by a growing community. ' + (audience ? 'Perfect for ' + audience + '.' : 'Made for you.'),
    cta: goal === 'leads' ? 'Sign Up' : goal === 'awareness' ? 'Learn More' : 'Shop Now'
  }));
  const targeting = {
    interests: (BENEFIT_WORDS[ck] ? [category, ck] : [category]).filter(Boolean).concat(['online shopping', 'small business']),
    ageRange: goal === 'awareness' ? '18-55' : '25-45',
    suggestedBudget: goal === 'awareness' ? '$5/day' : '$15/day'
  };
  return { ads, targeting };
}

// 3) MAGIC CONTENT: social calendar of fresh posts
function buildContent(input) {
  const { name = 'My Product', category = '', days = 7, caption = '' } = input;
  const ck = catKey(category || caption);
  const benefits = BENEFIT_WORDS[ck] || BENEFIT_WORDS.default;
  const themes = ['Behind the scenes', 'Customer spotlight', 'Tip of the day', 'Product feature',
    'Founder story', 'Q&A', 'Limited offer', 'Community shoutout', 'How it\'s made', 'Before & after'];
  const posts = [];
  for (let d = 0; d < Math.min(30, Math.max(1, +days || 7)); d++) {
    const seed = hash(name + d + category);
    const theme = themes[d % themes.length];
    posts.push({
      day: d + 1,
      theme,
      caption: theme + ': ' + name + ' — ' +
        pick(['here\'s why it matters', 'the story you didn\'t know', 'a little secret', 'you asked, we answered'], seed) +
        '. Feel ' + pick(benefits, seed) + '. ',
      hashtags: ['#' + name.replace(/\s+/g, ''), '#' + (ck), '#smallbusiness', '#' + pick(benefits, seed)].map(h => h.replace(/[^#\w]/g, '')),
      format: pick(['Reel', 'Carousel', 'Story', 'Single image', 'Live'], seed)
    });
  }
  return { posts };
}

// 4) COMMUNITY: suggested events/challenges
function buildCommunity(input) {
  const { name = 'My Community', category = '' } = input;
  const ck = catKey(category);
  const seed = hash(name + category);
  const ideas = [
    { type: 'Challenge', title: '7-Day ' + (category || name) + ' Challenge', desc: 'A week of small daily wins to build momentum with your community.' },
    { type: 'Event', title: 'Live Q&A with ' + name, desc: 'Host a live session, answer questions, and deepen trust.' },
    { type: 'Email', title: 'Weekly ' + (category || 'insider') + ' newsletter', desc: 'Share one tip + one offer every week to your owned list.' },
    { type: 'Challenge', title: 'Refer-a-friend week', desc: 'Reward members who bring a friend into the community.' }
  ];
  return { ideas: ideas.map((x, i) => Object.assign({ id: i + 1 }, x)) };
}

// Async wrappers that try the free LLM first, then fall back to deterministic.
async function storeAI(input) {
  const base = buildStore(input);
  const llm = await llmChain(
    'You are an expert DTC copywriter. Return ONLY a punchy 2-sentence product description.',
    'Product: ' + input.name + '. Category: ' + (input.category || '') + '. Photo: ' + (input.caption || '') + '. Audience: ' + (input.audience || '') + '.'
  ).catch(() => null);
  if (llm && llm.text) { base.description = llm.text.trim(); base.engine = llm.engine; }
  else base.engine = 'on-device';
  return base;
}

module.exports = { engineStatus, buildStore, buildAds, buildContent, buildCommunity, storeAI, llmChain };
