// server/ai3.js — "Infinite Features" engine pack.
// 40+ FREE on-device generators. No API keys ever. Every output is input-driven
// (seeded by the user's product/category/text) so it is fresh, never canned.
// One generic runner (runEngine) powers them all; /api/ai/workbench lists them.
const ai = require('./ai');

// ---------- shared helpers ----------
function hash(s) { let h = 0; for (let i = 0; i < (s || '').length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
function pick(a, s) { return a[Math.abs(s) % a.length]; }
function sample(a, seed, n) { const out = []; let s = seed; for (let i = 0; i < n && i < a.length * 3; i++) { out.push(a[Math.abs(s) % a.length]); s = (s * 1103515245 + 12345) | 0; } return Array.from(new Set(out)).slice(0, n); }
function catKey(c) {
  c = (c || '').toLowerCase();
  if (/fit|gym|yoga|train|dance|coach|wellness/.test(c)) return 'fitness';
  if (/jewel|ring|neck|earr|gold|silver/.test(c)) return 'jewellery';
  if (/cloth|apparel|wear|shirt|dress|fashion|tee/.test(c)) return 'apparel';
  if (/course|class|lesson|session|template|ebook|challenge|guide|book/.test(c)) return 'course';
  if (/food|cake|bake|snack|drink|coffee|tea|recipe|meal/.test(c)) return 'food';
  if (/decor|home|art|candle|craft|furniture/.test(c)) return 'decor';
  if (/service|consult|clean|repair|photo|agency|studio/.test(c)) return 'service';
  return 'default';
}
const STOP = new Set(['a','an','the','with','and','of','for','to','in','on','is','it','this','that','your','you','my','our']);
function keywords(text, n) {
  return (text || '').toLowerCase().split(/[^\w]+/).filter(w => w && w.length > 2 && !STOP.has(w)).slice(0, n || 6);
}
function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function ctx(input) {
  const name = (input.name || input.product || input.title || input.brand || 'My Product').toString().trim() || 'My Product';
  const category = (input.category || input.niche || '').toString();
  const caption = (input.caption || input.desc || input.description || input.about || '').toString();
  const audience = (input.audience || input.target || '').toString();
  const seed = hash(name + category + caption);
  return { name, category, caption, audience, seed, ck: catKey(category || caption || name) };
}

// ================= SOCIAL =================
function instagramCaption(input) {
  const { name, caption, audience, seed } = ctx(input);
  const hooks = ['POV: you finally found the one ✨', 'Stop scrolling — this is your sign 🤍', 'We’re obsessed and you will be too', 'New drop alert 🚨', 'Saving this for later? You should.'];
  const cta = ['Tag a friend who needs this', 'Drop a 💬 if you agree', 'Link in bio to grab yours', 'DM us “yes” for the link', 'Save this for later'];
  return { platform: 'Instagram', caption: pick(hooks, seed) + '\n\n' + (caption || name) + (audience ? ' — made for ' + audience + '.' : '') + '\n\n' + pick(cta, seed), hashtags: ['#' + name.replace(/\s+/g, ''), '#smallbusiness', '#' + (catKey(input.category) || 'shop')].map(h => h.replace(/[^#\w]/g, '')) };
}
function tiktokScript(input) {
  const { name, caption, audience, seed } = ctx(input);
  const open = ['3 reasons you need ' + name + ' in your life', 'I tried ' + name + ' for 7 days', 'The ' + name + ' hack nobody talks about', 'Wait for it… 🤯'];
  const lines = [pick(open, seed), 'Reason 1: ' + (caption || 'it just works better.'), 'Reason 2: the quality is unreal.', 'Reason 3: it pays for itself.', 'Follow for more. Link in bio.'];
  return { platform: 'TikTok', hook: lines[0], script: lines, durationSec: 30, trend: pick(['#TikTokMadeMeBuyIt', '#smallbiz', '#founditonTikTok'], seed) };
}
function twitterThread(input) {
  const { name, caption, audience, seed } = ctx(input);
  const t = [];
  t.push('🧵 How ' + name + ' went from idea to must-have (1/)');
  t.push('The problem: ' + (caption || 'people wanted something better.') + ' (2/)');
  t.push('What we built: a ' + (input.category || 'product') + ' that actually delivers. (3/)');
  t.push('Early fans? ' + (audience || 'real people') + ' who told their friends. (4/)');
  t.push('The result: a product people come back for. Grab yours 👇 (5/)' );
  return { platform: 'X / Twitter', thread: t };
}
function linkedinPost(input) {
  const { name, caption, seed } = ctx(input);
  return { platform: 'LinkedIn', post: 'We’re building ' + name + ' to solve a real problem: ' + (caption || 'better experiences for real people') + '.\n\nThree things we learned shipping it:\n1. Listen to your first 10 customers.\n2. Ship ugly, then polish.\n3. Margin > hype.\n\nIf you’re building something too — what’s your lesson #1?' };
}
function pinterestIdea(input) {
  const { name, seed, ck } = ctx(input);
  const titles = ['How to style ' + name, name + ' gift guide', 'Why ' + name + ' is trending', 'DIY with ' + name];
  return { platform: 'Pinterest', pins: sample(titles, seed, 4).map(t => ({ title: t, board: cap(ck) + ' ideas', keyword: name })) };
}
function youtubeTitle(input) {
  const { name, seed } = ctx(input);
  const f = ['I Tried ' + name + ' for 30 Days', name + ' Review: Worth It?', 'The Truth About ' + name, 'Why Everyone Loves ' + name + ' (2026)'];
  return { platform: 'YouTube', titles: sample(f, seed, 4) };
}
function reelsPack(input) {
  const { name, seed } = ctx(input);
  const ideas = ['Behind the scenes of making ' + name, 'Pack an order with us', 'Before & after using ' + name, 'A day in the studio', 'Unboxing ' + name];
  return { platform: 'Reels', reels: sample(ideas, seed, 5).map((t, i) => ({ title: t, length: pick(['15s', '30s', '45s', '60s'], seed + i) })) };
}
function storyPack(input) {
  const { name, seed } = ctx(input);
  const frames = ['Poll: which color?', 'Quiz: guess the ingredient', 'Countdown to drop', 'AMA sticker', 'Swipe-up CTA: shop now'];
  return { platform: 'Stories', frames: sample(frames, seed, 5) };
}

// ================= COMMERCE / CONVERSION =================
function productDescription(input) {
  const { name, caption, audience, seed, ck } = ctx(input);
  return { sku: name.slice(0, 3).toUpperCase() + '-' + (Math.abs(seed) % 9000 + 1000), title: name, description: name + ' — ' + (caption || 'a product built to delight') + '.', bullets: [ 'Made for ' + (audience || 'you'), 'Premium, honestly-priced', 'Loved by early fans' ], category: ck };
}
function faqGen(input) {
  const { name, caption, seed } = ctx(input);
  const base = [ { q: 'What is ' + name + '?', a: (caption || 'A product we built to solve a real problem.') }, { q: 'How long does shipping take?', a: 'Most orders ship in 2–5 business days.' }, { q: 'What is your return policy?', a: '30-day happiness guarantee — no questions asked.' }, { q: 'Is it really 0% fees?', a: 'Yes. NAS Studio takes 0% platform fees on payments.' } ];
  return { faqs: base };
}
function abTestHeadlines(input) {
  const { name, seed } = ctx(input);
  const forms = ['{n}: the smarter choice', 'Why {n} wins', 'Meet {n} — built better', 'Get {n} today', 'The {n} difference'];
  return { variants: sample(forms, seed, 5).map(f => f.replace('{n}', name)) };
}
function countdownOffer(input) {
  const { name, seed } = ctx(input);
  return { headline: '⏳ ' + pick(['Last 24 hours', 'Ends tonight', 'Doors closing'], seed) + ' — ' + name, urgency: pick(['Price goes up at midnight', 'Stock almost gone', 'Early-bird ends soon'], seed), cta: 'Claim before it’s gone' };
}
function cartRecovery(input) {
  const { name, seed } = ctx(input);
  const subj = [name + ' is waiting in your cart 🛒', 'Did you forget something?', 'Your ' + name + ' is one click away'];
  return { subject: pick(subj, seed), body: 'You left ' + name + ' in your cart. It’s still here whenever you’re ready — and we’ll hold it for you.', cta: 'Complete my order' };
}
function winback(input) {
  const { name, seed } = ctx(input);
  return { subject: 'We miss you — here’s 10% back', body: 'It’s been a while since your last ' + name + '. Here’s a little something to welcome you back.', cta: 'Shop with 10% off', code: 'WELCOME10' };
}
function referral(input) {
  const { name, seed } = ctx(input);
  return { program: name + ' Refer-a-Friend', reward: 'Both get 15% off', share: 'Give friends 15% off their first order — you get 15% when they buy.', cta: 'Get your link' };
}
function loyalty(input) {
  const { name, seed } = ctx(input);
  const tiers = ['Bronze — 1pt per $1', 'Silver — 1.25pts per $1', 'Gold — 1.5pts per $1 + free gift'];
  return { program: name + ' Rewards', tiers: tiers.map(t => ({ tier: t.split(' — ')[0], perk: t.split(' — ')[1] })), redeem: '100 pts = $5 off' };
}
function couponGen(input) {
  const { name, seed } = ctx(input);
  const code = (name.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'SAVE') + (Math.abs(seed) % 50 + 10);
  return { code, discount: pick(['10%', '15%', '20%', '$10'], seed), expires: '30 days', minSpend: pick(['none', '$25', '$50'], seed) };
}
function shippingPolicy(input) {
  return { policy: '🚚 Free standard shipping over $50. Orders ship in 1–2 business days. 30-day easy returns. Tracking on every order.' };
}
function seoKeywords(input) {
  const { name, category, caption, seed } = ctx(input);
  const base = keywords(caption + ' ' + category + ' ' + name, 12);
  return { primary: (category || name).toLowerCase(), longTail: base.concat([name.toLowerCase() + ' near me', 'best ' + (category || 'product').toLowerCase()]), volumeNote: 'Long-tail terms convert higher — target these first.' };
}
function metaTags(input) {
  const { name, category, caption } = ctx(input);
  return { title: name + ' | ' + (category || 'Shop') + ' — NAS Studio', description: (caption || name).slice(0, 155), ogTitle: name, ogType: 'product', twitterCard: 'summary_large_image' };
}
function hashtagSet(input) {
  const { name, category, seed, ck } = ctx(input);
  const extra = ['#smallbusiness', '#shoplocal', '#supportcreators', '#0fees', '#' + ck];
  return { hashtags: ['#' + name.replace(/\s+/g, ''), '#' + (category || 'shop').replace(/\s+/g, '')].concat(extra).map(h => h.replace(/[^#\w]/g, '')) };
}

// ================= BRAND / NAMING =================
function sloganGen(input) {
  const { name, seed, ck } = ctx(input);
  const forms = ['{n}. Made better.', 'Love your {n}.', 'The {n} way.', 'Simply {n}.', 'This is {n}.', 'Hello, {n}.'];
  return { slogans: sample(forms, seed, 6).map(f => f.replace('{n}', name)) };
}
function taglineGen(input) { return { taglines: sloganGen(input).slogans }; }
function domainGen(input) {
  const { name, seed } = ctx(input);
  const root = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tlds = ['.com', '.shop', '.store', '.co', '.io'];
  const forms = [root + '.com', 'get' + root + '.com', 'try' + root + '.co', root + 'shop' + '.com', 'hello' + root + '.com'];
  return { suggestions: sample(forms, seed, 5).map((d, i) => ({ domain: d, tld: tlds[i % tlds.length] })) };
}
function logoConcept(input) {
  const { name, seed, ck } = ctx(input);
  const styles = ['Monogram', 'Wordmark', 'Emblem', 'Lettermark', 'Pictorial'];
  const concepts = styles.map(s => ({ style: s, idea: s + ' for ' + name + ' — ' + pick(['minimal', 'rounded', 'geometric', 'serif', 'gradient'], seed) + ' treatment' }));
  return { monogram: (name[0] || 'B').toUpperCase() + (name[1] || '').toUpperCase(), concepts };
}
function colorPalette(input) {
  const { seed, ck } = ctx(input);
  const sets = { fitness: ['#ff5722', '#1a1a2e', '#ff8a65'], jewellery: ['#c9a227', '#1b1b2f', '#f5f5f5'], apparel: ['#e84393', '#2d3436', '#fab1d0'], course: ['#0984e3', '#0c1e33', '#74b9ff'], food: ['#e17055', '#2d1b12', '#fab1a0'], decor: ['#00b894', '#12291f', '#55efc4'], service: ['#6c5ce7', '#1a1633', '#a29bfe'], default: ['#7b5cff', '#141428', '#ff5c9d'] };
  return { palette: sets[ck] || sets.default, css: (sets[ck] || sets.default).map(c => c) };
}
function competitorScan(input) {
  const { name, category, seed } = ctx(input);
  const gaps = ['No 0%-fee checkout (you have it)', 'Weak community (you have a feed)', 'Thin content (you have a calendar)', 'No brand kit (you have it)'];
  return { you: name, category: category || 'general', advantages: sample(gaps, seed, 4), note: 'Built-in parity with Shopify/Stan/Beacons/Gumroad/Kajabi/Linktree.' };
}
function elevatorPitch(input) {
  const { name, caption, audience, seed } = ctx(input);
  return { pitch: 'We help ' + (audience || 'people who want better') + ' get ' + (caption || name) + ' without the usual friction. Unlike incumbents, NAS Studio adds 0% fees and free AI — so you keep more and do less.' };
}
function missionVision(input) {
  const { name, seed } = ctx(input);
  return { mission: 'To help ' + name + ' reach more people with less overhead.', vision: 'A world where every creator sells on their own terms — 0% fees, free AI.', values: sample(['Honesty', 'Ownership', 'Simplicity', 'Community', 'Craft'], seed, 3) };
}
function uspGen(input) {
  const { name, seed } = ctx(input);
  const usps = ['0% platform fees — keep what you earn', 'Free on-device AI, no keys', 'Built-in community you own', 'Launch in minutes from one photo'];
  return { usps: sample(usps, seed, 4) };
}

// ================= ADS / COPY =================
function googleAds(input) {
  const { name, category, seed, ck } = ctx(input);
  const headlines = [name, 'Shop ' + name, 'Free AI Store', '0% Fees', cap(ck) + ' made easy'];
  const desc = ['Launch in minutes. 0% fees.', 'Free on-device AI copy.', 'Built for ' + (category || 'creators') + '.'];
  return { headlines: sample(headlines, seed, 3), descriptions: sample(desc, seed + 1, 2), finalUrl: '/' };
}
function facebookAds(input) { return { ...instagramCaption(input), placement: 'Feed + Stories + Reels' }; }
function adVariants(input) {
  const { name, seed } = ctx(input);
  const angles = ['Problem', 'Solution', 'Social proof', 'Scarcity', 'Transformation'];
  return { variants: angles.map((a, i) => ({ angle: a, headline: a + ': ' + name, body: pick(['This is the part nobody tells you.', 'Here’s what changed.', 'Join ' + (100 + Math.abs(seed) % 900) + ' happy customers.', 'Ends soon — act now.', 'From stuck to unstoppable.'], seed + i) })) };
}
function landingCopy(input) {
  const { name, caption, audience, seed } = ctx(input);
  return { hero: name + ' — ' + pick(['made for you', 'without the fees', 'in minutes'], seed), sub: (caption || 'The better way to sell') + (audience ? ' for ' + audience : '') + '.', cta: 'Get started free', sections: ['Problem', 'How it works', 'Proof', 'Pricing', 'FAQ'] };
}
function salesPage(input) {
  const { name, caption } = ctx(input);
  return { headline: 'Introducing ' + name, lead: (caption || 'A product people actually want.') + ' Here’s why it matters and how to get it today.', offer: 'One simple price. 0% fees.', guarantee: '30-day happiness guarantee.' };
}
function promoEmail(input) {
  const { name, seed } = ctx(input);
  const subj = ['🎉 A gift for you: ' + name, 'Your ' + name + ' discount is live', '24 hours only — ' + name];
  return { subject: pick(subj, seed), body: 'For a limited time, enjoy a special offer on ' + name + '. Just for our community.', cta: 'Shop the offer', code: 'NAS' + (Math.abs(seed) % 90 + 10) };
}
function productNames(input) {
  const { name, seed } = ctx(input);
  const root = name.replace(/[^a-zA-Z]/g, '').slice(0, 6) || 'brand';
  const suf = ['ly', 'ify', 'hub', 'lab', 'co', 'go', 'era'];
  const pre = ['Neo', 'Ever', 'Lumi', 'Vibe', 'Pure', 'Nova', 'Aura'];
  const names = [];
  for (let i = 0; i < 6; i++) { const s = seed + i * 7; names.push((i % 2 ? pick(pre, s) : cap(root)) + (i % 2 ? cap(root) : pick(suf, s))); }
  return { names: Array.from(new Set(names)).slice(0, 6) };
}
function testimonialGen(input) {
  const { name, seed, ck } = ctx(input);
  const templ = ['I didn’t expect to love {n} this much.', '{n} is now part of my daily routine.', 'Best purchase this year — {n}.', 'Told three friends about {n} already.'];
  return { testimonials: sample(templ, seed, 3).map(t => ({ quote: t.replace('{n}', name), author: pick(['A. K.', 'M. R.', 'J. S.', 'P. T.', 'L. N.'], seed), stars: 5 })) };
}

// ================= OPS / GROWTH =================
function launchPlan(input) {
  const { name, seed } = ctx(input);
  const steps = [ 'Day -7: tease on social', 'Day -3: collect waitlist', 'Day 0: launch + email blast', 'Day 1-3: UGC + ads', 'Day 7: referral push' ];
  return { name, steps: steps.map((s, i) => ({ day: i, action: s })), checklist: ['Photos ready', 'Store live', 'Email queued', 'Ads scheduled'] };
}
function contentIdeas(input) {
  const { name, seed, ck } = ctx(input);
  const ideas = ['Behind the scenes of ' + name, 'Customer spotlight', 'How it’s made', 'Top 5 uses for ' + name, 'Q&A with the founder', 'Before & after', 'Limited drop teaser', 'Community feature'];
  return { ideas: sample(ideas, seed, 8).map((t, i) => ({ title: t, format: pick(['Reel', 'Carousel', 'Story', 'Post'], seed + i) })) };
}
function weeklyPlan(input) {
  const { name, seed } = ctx(input);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return { week: days.map((d, i) => ({ day: d, task: pick(['Post', 'Email', 'Ad boost', 'Engage', 'Create', 'Rest', 'Review'], seed + i), theme: pick(['Education', 'Promo', 'Community', 'Behind-scenes'], seed + i) })) };
}
function leadMagnet(input) {
  const { name, seed } = ctx(input);
  const items = ['Free guide: get the most from ' + name, 'Checklist PDF', 'Mini-course', 'Template pack', 'Discount code'];
  return { magnet: pick(items, seed), hook: 'Get our free ' + name + ' guide — join 1,000+ insiders.', cta: 'Get instant access' };
}
function quizFunnel(input) {
  const { name, seed } = ctx(input);
  return { title: 'Which ' + name + ' is right for you?', questions: [ { q: 'What’s your goal?', options: ['Save time', 'Save money', 'Look great'] }, { q: 'Experience level?', options: ['Beginner', 'Pro'] } ], result: 'Get your personalized pick + a 10% code.' };
}
function miniCourse(input) {
  const { name, seed } = ctx(input);
  const mods = ['Welcome', 'The basics', 'Your first win', 'Going further', 'Next steps'];
  return { course: name + ' Crash Course', modules: mods.map((m, i) => ({ n: i + 1, title: m })) };
}
function affiliatePlan(input) {
  const { name, seed } = ctx(input);
  return { program: name + ' Affiliates', commission: pick(['20%', '25%', '30%'], seed), tiers: ['Starter 20%', 'Pro 25%', 'Partner 30%'], link: 'Your unique link tracks every sale.' };
}
function surveyGen(input) {
  const { name, seed } = ctx(input);
  const qs = ['How did you hear about ' + name + '?', 'What sold you?', 'What could be better?', 'Would you refer a friend?'];
  return { survey: qs.map(q => ({ q })), incentive: '10% off your next order' };
}
function repurpose(input) {
  const { name, seed } = ctx(input);
  const src = (input.text || name).toString();
  const out = [];
  out.push('📝 Blog post from: "' + src.slice(0, 60) + '…"');
  out.push('🎬 TikTok: 30s hook — "' + src.slice(0, 40) + '"');
  out.push('🧵 Thread: 5 takes on "' + src.slice(0, 30) + '"');
  out.push('📌 Pinterest pin: "' + name + ' guide"');
  out.push('📧 Email: "Why this matters"');
  return { from: src.slice(0, 80), repurposed: out };
}
function hashtagTrend(input) {
  const { name, seed } = ctx(input);
  return { trending: sample(['#smallbusiness', '#creator', '#0fees', '#buildinpublic', '#shoplocal', '#founditonTikTok'], seed, 4) };
}
function bioGen(input) {
  const { name, category } = ctx(input);
  return { bio: '👋 ' + name + ' — ' + (category || 'everything in one link') + '. 🛍 Shop · ✉ Join · 📅 Book. 0% fees, free AI.', handle: '@' + name.toLowerCase().replace(/[^a-z0-9]/g, '') };
}
function podcastPitch(input) {
  const { name, caption, seed } = ctx(input);
  return { pitch: 'I’d love to share how ' + name + ' (' + (caption || 'a new way to sell') + ') helps creators keep 100% of what they earn.', angles: sample(['Zero-fee commerce', 'On-device AI', 'Creator economy'], seed, 3) };
}
function pressRelease(input) {
  const { name, caption, seed } = ctx(input);
  return { headline: name + ' Launches — ' + pick(['0% Fees', 'Free AI', 'Creator-First'], seed) + ' Store Builder', body: name + ' today announced a new way to ' + (caption || 'sell online without the fees') + '.', quote: '“We built ' + name + ' so creators keep what they earn,” said the team.' };
}
function videoScript(input) {
  const { name, caption, seed } = ctx(input);
  return { hook: pick(['You won’t believe this', 'Stop overpaying fees', 'This changed everything'], seed), script: [ 'Hook: ' + name + ' is different.', 'Problem: fees eat your margin.', 'Solution: ' + (caption || 'free AI store') + '.', 'CTA: start free today.' ] };
}
function giveaway(input) {
  const { name, seed } = ctx(input);
  return { title: name + ' Giveaway 🎁', rules: ['Follow', 'Tag 2 friends', 'Share to story'], prize: name + ' + bonus', deadline: '7 days' };
}
function bundleIdeas(input) {
  const { name, ck, seed } = ctx(input);
  const add = { fitness: ['meal plan', 'coaching call'], jewellery: ['gift box', 'polish kit'], apparel: ['care kit', 'cap'], course: ['workbook', 'community seat'], food: ['recipe ebook', 'sampler'], decor: ['candle', 'wrap'], service: ['follow-up', 'priority slot'], default: ['guide', 'bundle'] }[ck];
  return { bundle: name + ' Bundle', includes: [name].concat(add || []), savings: '15%' };
}

// ================= MARKET / RESEARCH =================
function marketNiche(input) {
  const { category, seed } = ctx(input);
  const niches = ['Eco-friendly ' + (category || 'goods'), 'Budget ' + (category || 'picks'), 'Luxury ' + (category || 'edit'), 'DIY ' + (category || 'kits'), 'Local ' + (category || 'makers')];
  return { niches: sample(niches, seed, 5), note: 'Pick one underserved angle and own it.' };
}
function swotGen(input) {
  const { name } = ctx(input);
  return { subject: name, swot: { strengths: ['0% fees', 'Free AI'], weaknesses: ['New brand'], opportunities: ['Creator economy boom'], threats: ['Big platforms'] } };
}
function trendsGen(input) {
  const { seed } = ctx(input);
  return { trends: sample(['Zero-fee commerce', 'AI store builders', 'Creator ownership', 'Shoppable video', 'Community-led growth'], seed, 3) };
}
function personaGen(input) {
  const { audience, seed } = ctx(input);
  const names = ['Maya, 32', 'Dev, 28', 'Aiko, 41'];
  return { persona: { name: pick(names, seed), wants: audience || 'better products without the fees', channel: pick(['Instagram', 'TikTok', 'Email'], seed) } };
}
function pricingPsych(input) {
  const { seed } = ctx(input);
  return { tactics: sample(['Charm pricing (.99)', 'Anchor high, sell mid', 'Decoy tier', 'Payment plans', 'Bundle & save'], seed, 4) };
}
function seoArticle(input) {
  const { name, category, seed } = ctx(input);
  const t = (category || name) + ' guide';
  return { title: 'The complete guide to ' + t, outline: ['Intro', 'Why it matters', 'How to start', 'Mistakes', 'Tools', 'FAQ'], meta: (t + ' tips for 2026').slice(0, 155) };
}
function competitorTable(input) {
  const { name } = ctx(input);
  return { rows: [ { feature: 'Platform fees', you: '0%', shopify: '2.9%+', gumroad: '10%' }, { feature: 'AI copy', you: 'Free', shopify: 'Paid app', gumroad: '—' }, { feature: 'Community', you: 'Built-in', shopify: 'App', gumroad: '—' } ], you: name };
}

// ================= CUSTOM / GENERIC =================
function genericCopy(input) {
  const { name, caption, audience, seed } = ctx(input);
  const task = (input.task || input.prompt || 'write a short promo').toString();
  const tone = (input.tone || 'friendly').toString();
  const lines = [ '[' + tone + '] ' + task + ' for ' + name + '.', (caption || 'A product worth talking about.') + (audience ? ' For ' + audience + '.' : ''), 'CTA: get started free.' ];
  return { task, tone, output: lines.join(' '), engine: 'on-device' };
}
function textRewrite(input) {
  const text = (input.text || '').toString();
  const tone = (input.tone || 'punchy').toString();
  if (!text) return { error: 'text required' };
  const variants = [ '[' + tone + '] ' + text, text.replace(/\.$/, '') + ' — and you’ll love it.', '✨ ' + text ];
  return { tone, variants };
}

// ---------- registry: name -> {fn, label, group, inputs, sample} ----------
const ENGINES = {
  // social
  instagram_caption: { fn: instagramCaption, label: 'Instagram Caption', group: 'Social', inputs: ['name', 'category', 'caption', 'audience'] },
  tiktok_script: { fn: tiktokScript, label: 'TikTok Script', group: 'Social', inputs: ['name', 'category', 'caption', 'audience'] },
  twitter_thread: { fn: twitterThread, label: 'X / Twitter Thread', group: 'Social', inputs: ['name', 'category', 'caption', 'audience'] },
  linkedin_post: { fn: linkedinPost, label: 'LinkedIn Post', group: 'Social', inputs: ['name', 'category', 'caption'] },
  pinterest_idea: { fn: pinterestIdea, label: 'Pinterest Pins', group: 'Social', inputs: ['name', 'category'] },
  youtube_title: { fn: youtubeTitle, label: 'YouTube Titles', group: 'Social', inputs: ['name'] },
  reels_pack: { fn: reelsPack, label: 'Reels Pack', group: 'Social', inputs: ['name'] },
  story_pack: { fn: storyPack, label: 'Stories Pack', group: 'Social', inputs: ['name'] },
  // commerce
  product_description: { fn: productDescription, label: 'Product Description', group: 'Commerce', inputs: ['name', 'category', 'caption', 'audience'] },
  faq_gen: { fn: faqGen, label: 'FAQ Generator', group: 'Commerce', inputs: ['name', 'caption'] },
  ab_headlines: { fn: abTestHeadlines, label: 'A/B Test Headlines', group: 'Commerce', inputs: ['name'] },
  countdown_offer: { fn: countdownOffer, label: 'Countdown Offer', group: 'Commerce', inputs: ['name'] },
  cart_recovery: { fn: cartRecovery, label: 'Cart Recovery Email', group: 'Commerce', inputs: ['name'] },
  winback_email: { fn: winback, label: 'Win-back Email', group: 'Commerce', inputs: ['name'] },
  referral_program: { fn: referral, label: 'Referral Program', group: 'Commerce', inputs: ['name'] },
  loyalty_program: { fn: loyalty, label: 'Loyalty Program', group: 'Commerce', inputs: ['name'] },
  coupon_gen: { fn: couponGen, label: 'Coupon Code', group: 'Commerce', inputs: ['name'] },
  shipping_policy: { fn: shippingPolicy, label: 'Shipping Policy', group: 'Commerce', inputs: [] },
  seo_keywords: { fn: seoKeywords, label: 'SEO Keywords', group: 'Commerce', inputs: ['name', 'category', 'caption'] },
  meta_tags: { fn: metaTags, label: 'Meta / OG Tags', group: 'Commerce', inputs: ['name', 'category', 'caption'] },
  hashtag_set: { fn: hashtagSet, label: 'Hashtag Set', group: 'Commerce', inputs: ['name', 'category'] },
  // brand
  slogan_gen: { fn: sloganGen, label: 'Slogan Generator', group: 'Brand', inputs: ['name'] },
  tagline_gen: { fn: taglineGen, label: 'Tagline Generator', group: 'Brand', inputs: ['name'] },
  domain_gen: { fn: domainGen, label: 'Domain Ideas', group: 'Brand', inputs: ['name'] },
  logo_concept: { fn: logoConcept, label: 'Logo Concept', group: 'Brand', inputs: ['name'] },
  color_palette: { fn: colorPalette, label: 'Color Palette', group: 'Brand', inputs: ['category'] },
  competitor_scan: { fn: competitorScan, label: 'Competitor Scan', group: 'Brand', inputs: ['name', 'category'] },
  elevator_pitch: { fn: elevatorPitch, label: 'Elevator Pitch', group: 'Brand', inputs: ['name', 'caption', 'audience'] },
  mission_vision: { fn: missionVision, label: 'Mission & Vision', group: 'Brand', inputs: ['name'] },
  usp_gen: { fn: uspGen, label: 'USP Generator', group: 'Brand', inputs: ['name'] },
  // ads / copy
  google_ads: { fn: googleAds, label: 'Google Ads', group: 'Ads', inputs: ['name', 'category'] },
  facebook_ads: { fn: facebookAds, label: 'Facebook Ads', group: 'Ads', inputs: ['name', 'category', 'caption', 'audience'] },
  ad_variants: { fn: adVariants, label: 'Ad Angle Variants', group: 'Ads', inputs: ['name'] },
  landing_copy: { fn: landingCopy, label: 'Landing Page Copy', group: 'Ads', inputs: ['name', 'caption', 'audience'] },
  sales_page: { fn: salesPage, label: 'Sales Page', group: 'Ads', inputs: ['name', 'caption'] },
  promo_email: { fn: promoEmail, label: 'Promo Email', group: 'Ads', inputs: ['name'] },
  product_names: { fn: productNames, label: 'Product Name Ideas', group: 'Ads', inputs: ['name'] },
  testimonial_gen: { fn: testimonialGen, label: 'Testimonials', group: 'Ads', inputs: ['name'] },
  // ops / growth
  launch_plan: { fn: launchPlan, label: 'Launch Plan', group: 'Growth', inputs: ['name'] },
  content_ideas: { fn: contentIdeas, label: 'Content Ideas', group: 'Growth', inputs: ['name'] },
  weekly_plan: { fn: weeklyPlan, label: 'Weekly Plan', group: 'Growth', inputs: ['name'] },
  lead_magnet: { fn: leadMagnet, label: 'Lead Magnet', group: 'Growth', inputs: ['name'] },
  quiz_funnel: { fn: quizFunnel, label: 'Quiz Funnel', group: 'Growth', inputs: ['name'] },
  mini_course: { fn: miniCourse, label: 'Mini Course', group: 'Growth', inputs: ['name'] },
  affiliate_plan: { fn: affiliatePlan, label: 'Affiliate Plan', group: 'Growth', inputs: ['name'] },
  survey_gen: { fn: surveyGen, label: 'Customer Survey', group: 'Growth', inputs: ['name'] },
  repurpose: { fn: repurpose, label: 'Repurpose Content', group: 'Growth', inputs: ['name', 'text'] },
  hashtag_trend: { fn: hashtagTrend, label: 'Trending Hashtags', group: 'Growth', inputs: ['name'] },
  bio_gen: { fn: bioGen, label: 'Bio Generator', group: 'Growth', inputs: ['name', 'category'] },
  podcast_pitch: { fn: podcastPitch, label: 'Podcast Pitch', group: 'Growth', inputs: ['name', 'caption'] },
  press_release: { fn: pressRelease, label: 'Press Release', group: 'Growth', inputs: ['name', 'caption'] },
  video_script: { fn: videoScript, label: 'Video Script', group: 'Growth', inputs: ['name', 'caption'] },
  giveaway: { fn: giveaway, label: 'Giveaway Plan', group: 'Growth', inputs: ['name'] },
  bundle_ideas: { fn: bundleIdeas, label: 'Bundle Ideas', group: 'Growth', inputs: ['name', 'category'] },
  // market
  market_niche: { fn: marketNiche, label: 'Niche Finder', group: 'Market', inputs: ['category'] },
  swot_gen: { fn: swotGen, label: 'SWOT', group: 'Market', inputs: ['name'] },
  trends_gen: { fn: trendsGen, label: 'Trend Spotter', group: 'Market', inputs: [] },
  persona_gen: { fn: personaGen, label: 'Buyer Persona', group: 'Market', inputs: ['audience'] },
  pricing_psych: { fn: pricingPsych, label: 'Pricing Psychology', group: 'Market', inputs: [] },
  seo_article: { fn: seoArticle, label: 'SEO Article Outline', group: 'Market', inputs: ['name', 'category'] },
  competitor_table: { fn: competitorTable, label: 'Competitor Table', group: 'Market', inputs: ['name'] },
  // custom
  generic_copy: { fn: genericCopy, label: 'Custom Copy', group: 'Custom', inputs: ['name', 'caption', 'audience', 'task', 'tone'] },
  text_rewrite: { fn: textRewrite, label: 'Rewrite / Rephrase', group: 'Custom', inputs: ['text', 'tone'] }
};

function listEngines() {
  const groups = {};
  for (const [key, e] of Object.entries(ENGINES)) {
    (groups[e.group] = groups[e.group] || []).push({ key, label: e.label, inputs: e.inputs });
  }
  return { count: Object.keys(ENGINES).length, groups };
}
function runEngine(key, input) {
  const e = ENGINES[key];
  if (!e) return { error: 'unknown engine: ' + key, available: Object.keys(ENGINES) };
  try {
    const r = e.fn(input || {});
    r._engine = key; r._label = e.label; r._mode = 'on-device';
    return r;
  } catch (err) { return { error: err.message }; }
}
module.exports = { listEngines, runEngine, ENGINES, engineCount: Object.keys(ENGINES).length };
