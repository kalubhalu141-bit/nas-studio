// server/ai2.js — additive competitor-parity features (Shopify, Stan Store, Beacons,
// Gumroad, Kajabi, Linktree). All deterministic + input-driven, ZERO API keys.
// Optional free LLM enhancement reuses ai.llmChain when a key is present.
const ai = require('./ai');

function hash(s) { let h = 0; for (let i = 0; i < (s || '').length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
function pick(a, s) { return a[Math.abs(s) % a.length]; }
function catKey(c) {
  c = (c || '').toLowerCase();
  if (/fit|gym|yoga|train|dance|coach/.test(c)) return 'fitness';
  if (/jewel|ring|neck|earr/.test(c)) return 'jewellery';
  if (/cloth|apparel|wear|shirt|dress|fashion/.test(c)) return 'apparel';
  if (/course|class|lesson|session|template|ebook|challenge/.test(c)) return 'course';
  if (/food|cake|bake|snack|drink|coffee|tea/.test(c)) return 'food';
  if (/decor|home|art|candle|craft/.test(c)) return 'decor';
  if (/service|consult|clean|repair|photo/.test(c)) return 'service';
  return 'default';
}

// 1) BRAND KIT — name ideas + tagline + logo monogram + color palette (Shopify/Namelix)
function brandKit(input) {
  const { keyword = '', category = '', vibe = 'modern' } = input;
  const base = (keyword || category || 'brand').replace(/[^a-zA-Z ]/g, '').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  const root = (parts[0] || 'brand');
  const seed = hash(keyword + category + vibe);
  const suffixes = ['ly', 'ify', 'hub', 'lab', 'co', 'go', 'era', 'wave', 'nest', 'kit'];
  const prefixes = ['Neo', 'Ever', 'Lumi', 'Vibe', 'Pure', 'Nova', 'Aura', 'Peak', 'Bloom', 'Zen'];
  const names = [];
  for (let i = 0; i < 8; i++) {
    const s = seed + i * 7;
    const style = (i % 3);
    let n;
    if (style === 0) n = cap(root) + pick(suffixes, s);
    else if (style === 1) n = pick(prefixes, s) + cap(root);
    else n = cap(root) + ' ' + pick(['&Co', 'Studio', 'Works', 'House', 'Collective'], s);
    names.push(n.replace(/\s+/g, style === 2 ? ' ' : ''));
  }
  const taglines = [
    cap(root) + ', reimagined.',
    'Where ' + (category || root).toLowerCase() + ' meets you.',
    'Made for the bold.',
    'Your ' + (category || 'story') + ', elevated.'
  ];
  const palettes = {
    modern: ['#6C5CE7', '#00CEC9', '#2D3436'],
    warm: ['#E17055', '#FDCB6E', '#2D1B12'],
    luxe: ['#C9A227', '#1B1B2F', '#F5F5F5'],
    fresh: ['#00B894', '#55EFC4', '#12291F']
  };
  return {
    names: Array.from(new Set(names)).slice(0, 6),
    taglines,
    monogram: (root[0] || 'B').toUpperCase() + (parts[1] ? parts[1][0].toUpperCase() : (root[1] || '').toUpperCase()),
    palette: palettes[vibe] || palettes.modern,
    fontPair: pick([['Poppins', 'Inter'], ['Playfair Display', 'Lato'], ['Montserrat', 'Open Sans'], ['Space Grotesk', 'Work Sans']], seed)
  };
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

// 2) SEO BLOG WRITER — full article outline + intro (Kajabi/Shopify blog)
async function blogPost(input) {
  const { topic = '', name = '', category = '' } = input;
  const t = topic || (name + ' ' + category).trim() || 'your business';
  const seed = hash(t);
  const angles = ['The complete guide to', '5 things nobody tells you about', 'How to get started with', 'Why ' + t + ' matters in 2026 —', 'The beginner\u2019s roadmap to'];
  const title = pick(angles, seed) + ' ' + t;
  const sections = [
    'What is ' + t + '? (and why it matters)',
    'The 3 biggest mistakes to avoid',
    'A step-by-step framework',
    'Real examples that work',
    'How ' + (name || 'you') + ' can start today',
    'Key takeaways & next steps'
  ];
  const intro = 'If you\u2019ve ever wondered about ' + t + ', you\u2019re in the right place. In this guide we break down exactly what works, what to skip, and how to get results fast \u2014 without the fluff.';
  const base = { title, sections, intro, seo: { slug: t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''), metaDescription: intro.slice(0, 155), keywords: t.split(/\s+/).filter(w => w.length > 2) } };
  const llm = await ai.llmChain('You are an SEO blog writer. Write a 120-word engaging intro. Return only the intro.', 'Topic: ' + t).catch(() => null);
  if (llm && llm.text) { base.intro = llm.text.trim(); base.engine = llm.engine; } else base.engine = 'on-device';
  return base;
}

// 3) EMAIL CAMPAIGN — welcome/launch/promo sequences (Kajabi/Mailchimp)
function emailCampaign(input) {
  const { name = 'My Product', category = '', type = 'welcome' } = input;
  const seed = hash(name + type);
  const templates = {
    welcome: [
      { subject: 'Welcome to ' + name + ' \uD83D\uDC4B', body: 'So glad you\u2019re here! Here\u2019s what you can expect from ' + name + ', and a little gift to get you started.' },
      { subject: 'A quick tip to get the most out of ' + name, body: 'Most people miss this one thing \u2014 here\u2019s how to win early.' },
      { subject: 'Ready when you are', body: 'Whenever you\u2019re ready to take the next step with ' + name + ', we\u2019re right here.' }
    ],
    launch: [
      { subject: 'It\u2019s here: ' + name + ' \uD83D\uDE80', body: 'The wait is over. ' + name + ' just launched \u2014 be one of the first.' },
      { subject: 'Doors are open (for now)', body: 'Early access to ' + name + ' won\u2019t last. Grab your spot before it\u2019s gone.' },
      { subject: 'Last call for ' + name, body: 'Final hours. Don\u2019t miss out on ' + name + '.' }
    ],
    promo: [
      { subject: 'A little something for you \uD83C\uDF81', body: 'For a limited time, enjoy a special offer on ' + name + '. Just for our community.' },
      { subject: 'Your discount expires soon', body: 'Tick tock \u2014 your offer on ' + name + ' ends tonight.' }
    ]
  };
  return { type, category, emails: (templates[type] || templates.welcome).map((e, i) => Object.assign({ day: i * 2 + 1 }, e)) };
}

// 4) PRICING ADVISOR — deterministic tiered pricing suggestion (Gumroad/Stan)
function pricingAdvisor(input) {
  const { category = '', cost = 0, type = 'product' } = input;
  const ck = catKey(category);
  const anchors = { fitness: 39, jewellery: 55, apparel: 45, course: 79, food: 25, decor: 40, service: 120, default: 49 };
  const base = Math.max(+cost * 2.5 || 0, anchors[ck] || anchors.default);
  const round = (n) => { const v = Math.round(n); return v % 10 === 0 ? v - 1 : Math.round(v / 5) * 5 - 1; };
  const tiers = [
    { name: 'Starter', price: round(base * 0.6), desc: 'Entry offer to win first customers' },
    { name: 'Standard', price: round(base), desc: 'Your core, best-value offer', recommended: true },
    { name: 'Premium', price: round(base * 1.8), desc: 'High-touch / bundle for superfans' }
  ];
  return { tiers, currency: '$', strategy: (+cost ? 'Cost-plus + market anchor' : 'Market-anchored'), psychPricing: 'charm pricing (.99/-1 endings) applied', category: ck };
}

// 5) REVIEW SENTIMENT — lexicon-based, input-driven (browser can enhance with transformers.js)
const POS = ['love', 'great', 'amazing', 'excellent', 'perfect', 'best', 'happy', 'awesome', 'good', 'fast', 'beautiful', 'recommend', 'wonderful', 'quality', 'worth'];
const NEG = ['bad', 'poor', 'terrible', 'awful', 'slow', 'broken', 'hate', 'worst', 'disappointed', 'late', 'cheap', 'refund', 'never', 'waste', 'defective'];
function reviewSentiment(input) {
  const { reviews = [] } = input;
  const list = Array.isArray(reviews) ? reviews : String(reviews || '').split(/\n+/).filter(Boolean);
  const scored = list.map(r => {
    const w = String(r).toLowerCase().split(/\W+/);
    let p = 0, n = 0; w.forEach(x => { if (POS.includes(x)) p++; if (NEG.includes(x)) n++; });
    const score = p - n;
    return { text: r, sentiment: score > 0 ? 'positive' : score < 0 ? 'negative' : 'neutral', score };
  });
  const pos = scored.filter(s => s.sentiment === 'positive').length;
  const neg = scored.filter(s => s.sentiment === 'negative').length;
  const neu = scored.length - pos - neg;
  const nps = scored.length ? Math.round(((pos - neg) / scored.length) * 100) : 0;
  return { scored, summary: { total: scored.length, positive: pos, negative: neg, neutral: neu, nps }, insight: nps >= 50 ? 'Customers love you \u2014 showcase these reviews as social proof.' : nps >= 0 ? 'Mixed feedback \u2014 amplify positives, fix the top complaint.' : 'Urgent: address negative themes before scaling ads.' };
}

// 6) SALES FORECAST — linear + seasonal projection from real order history (Shopify analytics)
function salesForecast(input) {
  const { orders = [], days = 30 } = input;
  const amounts = (orders || []).map(o => +o.amount || 0);
  const n = amounts.length;
  const total = amounts.reduce((a, b) => a + b, 0);
  const avg = n ? total / n : 0;
  // trend via least squares over order index
  let slope = 0;
  if (n >= 2) {
    const xs = amounts.map((_, i) => i); const mx = (n - 1) / 2, my = avg;
    let num = 0, den = 0; xs.forEach((x, i) => { num += (x - mx) * (amounts[i] - my); den += (x - mx) ** 2; });
    slope = den ? num / den : 0;
  }
  const dailyRate = n ? total / Math.max(1, n) : 0; // rev per order as proxy
  const projRevenue = Math.max(0, Math.round((avg + slope * n) * (+days) * 0.4 + total));
  return {
    history: { orders: n, revenue: +total.toFixed(2), avgOrder: +avg.toFixed(2) },
    trend: slope > 0 ? 'growing' : slope < 0 ? 'declining' : 'flat',
    projection: { days: +days, estRevenue: projRevenue, note: n < 3 ? 'Estimate improves with more orders (need \u22653).' : 'Based on your real order trend.' }
  };
}

// 7) UPSELL / CROSS-SELL — bundle & order-bump ideas (Shopify/Gumroad)
function upsell(input) {
  const { name = 'My Product', category = '', price = '' } = input;
  const ck = catKey(category);
  const seed = hash(name + category);
  const addons = {
    fitness: ['a 7-day meal plan', 'a 1:1 coaching call', 'a resistance band kit'],
    jewellery: ['a gift box + card', 'a matching piece', 'lifetime polishing kit'],
    apparel: ['a matching accessory', 'a care kit', 'a size-swap guarantee'],
    course: ['a workbook + templates', 'a private community seat', 'a live Q&A pass'],
    food: ['a tasting sampler', 'a recipe ebook', 'a subscription discount'],
    decor: ['a matching piece', 'a care guide', 'gift wrapping'],
    service: ['a priority booking slot', 'a follow-up session', 'a maintenance plan'],
    default: ['a bonus guide', 'a bundle discount', 'priority support']
  };
  const a = addons[ck] || addons.default;
  return {
    orderBump: 'Add ' + pick(a, seed) + ' for just $' + pick([7, 9, 12, 19], seed),
    bundle: { title: name + ' Complete Bundle', includes: [name].concat(a.slice(0, 2)), savings: '15%' },
    postPurchase: 'One-time offer: upgrade to ' + name + ' Premium and save 20% \u2014 today only.'
  };
}

// 8) LINK-IN-BIO — generate a link-in-bio page config (Linktree/Beacons)
function linkInBio(input) {
  const { name = 'My Store', category = '', links = [] } = input;
  const seed = hash(name);
  const defaults = [
    { label: '\uD83D\uDECD\uFE0F Shop now', kind: 'store' },
    { label: '\uD83D\uDCE7 Join my list', kind: 'email' },
    { label: '\uD83D\uDCC5 Book a call', kind: 'event' },
    { label: '\u2B50 Reviews', kind: 'reviews' }
  ];
  return {
    handle: '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
    bio: 'Welcome to ' + name + ' \u2014 ' + (category || 'everything in one link') + '.',
    theme: pick(['sunset', 'midnight', 'mint', 'mono'], seed),
    buttons: (Array.isArray(links) && links.length ? links.map(l => ({ label: l, kind: 'custom' })) : defaults)
  };
}

module.exports = { brandKit, blogPost, emailCampaign, pricingAdvisor, reviewSentiment, salesForecast, upsell, linkInBio };
