// public/app.js — NAS Studio front-end. Resilient fetch + all feature flows.
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
let STATE = { caption: '', store: null, storeId: null };

async function api(path, body, method) {
  const opt = { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json' } };
  if (body) opt.body = JSON.stringify(body);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 30000); opt.signal = ctrl.signal;
  try { const r = await fetch(path, opt); clearTimeout(t); return await r.json(); }
  catch (e) { clearTimeout(t); return { error: e.message || 'network' }; }
}

function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

// ---- tab nav ----
function showTab(id) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === id));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + id));
}

// ---- Step 1+2: photo -> caption -> store ----
function initBuilder() {
  const fileEl = $('#photo'), prev = $('#preview'), status = $('#capStatus');
  fileEl.addEventListener('change', async () => {
    const f = fileEl.files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    prev.src = url; prev.style.display = 'block';
    if ($('#useVision').checked) {
      status.textContent = 'Loading free vision model…';
      const cap = await window.NASVision.captionImage(url, (m) => status.textContent = m || '');
      if (cap) { STATE.caption = cap; $('#pcaption').value = cap; status.textContent = '✓ AI saw: "' + cap + '"'; }
      else status.textContent = 'Vision model unavailable — describe your product below instead.';
    } else status.textContent = '';
  });

  $('#buildStore').addEventListener('click', async () => {
    const input = {
      name: $('#pname').value.trim() || 'My Product',
      category: $('#pcategory').value.trim(),
      caption: $('#pcaption').value.trim() || STATE.caption,
      price: $('#pprice').value.trim(),
      audience: $('#paudience').value.trim(),
      tone: $('#ptone').value
    };
    const out = $('#storeOut'); out.innerHTML = spinner('AI is building your store…');
    const s = await api('/api/ai/store', input);
    if (s.error && !s.headline) { out.innerHTML = retry('Store build failed', () => $('#buildStore').click()); return; }
    STATE.store = Object.assign({ input }, s);
    renderStore(s, input);
    // auto-persist
    const saved = await api('/api/stores', { name: input.name, category: input.category, data: STATE.store });
    if (saved && saved.id) { STATE.storeId = saved.id; }
  });
}

function renderStore(s, input) {
  const [accent, bg] = s.palette || ['#6C5CE7', '#141428'];
  $('#storeOut').innerHTML = `
    <div class="store-preview" style="--accent:${accent};--bg:${bg}">
      <div class="sp-hero">
        ${$('#preview').src ? `<img src="${$('#preview').src}" class="sp-img">` : ''}
        <div>
          <div class="sp-badge">${esc(input.category || s.category || 'Shop')}</div>
          <h2>${esc(s.headline)}</h2>
          <p class="sp-sub">${esc(s.sub)}</p>
          ${input.price ? `<div class="sp-price">${esc(input.price)}</div>` : ''}
          <button class="sp-cta" onclick="openCheckout('${esc(input.name)}','${esc(input.price)}')">${esc(s.cta)}</button>
          <span class="sp-fee">0% platform fees</span>
        </div>
      </div>
      <div class="sp-body">
        <p>${esc(s.description)}</p>
        <ul>${(s.bullets || []).map(b => '<li>' + esc(b) + '</li>').join('')}</ul>
        <div class="sp-seo"><strong>SEO title:</strong> ${esc(s.seo && s.seo.title)}<br>
        <strong>Meta:</strong> ${esc(s.seo && s.seo.description)}<br>
        <strong>Keywords:</strong> ${((s.seo && s.seo.keywords) || []).map(esc).join(', ')}</div>
        <div class="engine-badge">Engine: ${esc(s.engine || 'on-device')}</div>
      </div>
    </div>`;
}

// ---- Magic Ads ----
function initAds() {
  $('#genAds').addEventListener('click', async () => {
    const input = ctx({ goal: $('#adGoal').value });
    const out = $('#adsOut'); out.innerHTML = spinner('Creating ad campaign…');
    const r = await api('/api/ai/ads', input);
    if (r.error) { out.innerHTML = retry('Ad generation failed', () => $('#genAds').click()); return; }
    out.innerHTML = `<div class="targeting">🎯 <strong>Targeting:</strong> ${r.targeting.interests.map(esc).join(', ')}
      · Age ${esc(r.targeting.ageRange)} · Budget ${esc(r.targeting.suggestedBudget)}</div>
      <div class="ad-grid">${r.ads.map(a => `<div class="ad-card">
        <div class="ad-pf">${esc(a.platform)}</div>
        <div class="ad-hl">${esc(a.headline)}</div>
        <p>${esc(a.primaryText)}</p>
        <p class="ad-desc">${esc(a.description)}</p>
        <button class="ad-cta">${esc(a.cta)}</button></div>`).join('')}</div>`;
  });
}

// ---- Magic Content ----
function initContent() {
  $('#genContent').addEventListener('click', async () => {
    const input = ctx({ days: $('#contentDays').value });
    const out = $('#contentOut'); out.innerHTML = spinner('Generating content calendar…');
    const r = await api('/api/ai/content', input);
    if (r.error) { out.innerHTML = retry('Content generation failed', () => $('#genContent').click()); return; }
    out.innerHTML = `<div class="cal">${r.posts.map(p => `<div class="cal-card">
      <div class="cal-day">Day ${p.day} · ${esc(p.format)}</div>
      <div class="cal-theme">${esc(p.theme)}</div>
      <p>${esc(p.caption)}</p>
      <div class="cal-tags">${p.hashtags.map(esc).join(' ')}</div></div>`).join('')}</div>`;
  });
}

// ---- Community ----
function initCommunity() {
  $('#genCommunity').addEventListener('click', async () => {
    const out = $('#communityOut'); out.innerHTML = spinner('Finding community ideas…');
    const r = await api('/api/ai/community', ctx({}));
    if (r.error) { out.innerHTML = retry('Failed', () => $('#genCommunity').click()); return; }
    out.innerHTML = r.ideas.map(i => `<div class="idea-card">
      <span class="idea-type">${esc(i.type)}</span>
      <h4>${esc(i.title)}</h4><p>${esc(i.desc)}</p>
      <button onclick="createEvent('${esc(i.title)}','${esc(i.type)}')">Add to feed</button></div>`).join('');
    loadFeed();
  });
  $('#joinBtn').addEventListener('click', async () => {
    const name = $('#memberName').value.trim(), email = $('#memberEmail').value.trim();
    if (!email) return toast('Email required');
    const r = await api('/api/members', { store_id: STATE.storeId || 0, name, email });
    if (r.id) { toast('Joined the community!'); $('#memberName').value = ''; $('#memberEmail').value = ''; loadFeed(); }
  });
}
async function createEvent(title, type) {
  await api('/api/events', { store_id: STATE.storeId || 0, title, type, whenAt: '' });
  toast('Added to community feed'); loadFeed();
}
async function loadFeed() {
  const ev = await api('/api/events'); const mem = await api('/api/members');
  const el = $('#feed');
  el.innerHTML = `<div class="feed-stat">${(mem || []).length} members · ${(ev || []).length} events</div>` +
    (ev || []).map(e => `<div class="feed-item">📣 <strong>${esc(e.type)}</strong>: ${esc(e.title)}</div>`).join('');
}

// ---- Zero Link checkout + orders ----
function openCheckout(product, price) {
  showTab('payments');
  $('#coProduct').value = product; $('#coAmount').value = (price || '').replace(/[^\d.]/g, '') || '0';
}
function initPayments() {
  $('#coPay').addEventListener('click', async () => {
    const body = { store_id: STATE.storeId || 0, product: $('#coProduct').value, buyer: $('#coBuyer').value.trim(),
      email: $('#coEmail').value.trim(), amount: $('#coAmount').value };
    if (!body.buyer || !body.email) return toast('Name & email required');
    const r = await api('/api/checkout', body);
    if (r.ok) { toast('Payment accepted — 0% fees!'); loadOrders(); }
    else toast(r.error || 'Checkout failed');
  });
  loadOrders();
}
async function loadOrders() {
  const o = await api('/api/orders'); const el = $('#orders');
  const total = (o || []).reduce((s, x) => s + (+x.amount || 0), 0);
  el.innerHTML = `<div class="feed-stat">${(o || []).length} orders · $${total.toFixed(2)} revenue · $0 fees</div>` +
    (o || []).map(x => `<div class="order-row"><span>${esc(x.product)}</span><span>${esc(x.buyer)}</span>
      <span>$${(+x.amount).toFixed(2)}</span><span class="paid">${esc(x.status)}</span></div>`).join('');
}

// ---- helpers ----
function ctx(extra) {
  const i = (STATE.store && STATE.store.input) || {};
  return Object.assign({
    name: i.name || $('#pname').value.trim() || 'My Product',
    category: i.category || $('#pcategory').value.trim(),
    caption: i.caption || STATE.caption, audience: i.audience || $('#paudience').value.trim()
  }, extra);
}
function spinner(m) { return `<div class="spin"><div class="loader"></div>${esc(m)}</div>`; }
function retry(m, fn) { const id = 'r' + Date.now(); setTimeout(() => { const b = document.getElementById(id); if (b) b.onclick = fn; }, 0);
  return `<div class="retry">${esc(m)}. <button id="${id}">Retry</button></div>`; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

async function initEngineBadge() {
  const e = await api('/api/ai/engines');
  $('#engineInfo').textContent = 'AI: ' + (e.mode || 'on-device') +
    (e.freeModels && e.freeModels.length ? (' · ' + e.freeModels.length + ' free LLMs') : ' · browser vision + on-device') ;
}

// ---- Studio Tools (competitor-parity) ----
function initTools() {
  bind('#genBrand', '#brandOut', () => api('/api/ai/brand', { keyword: $('#brandKw').value.trim(), category: ctx({}).category, vibe: $('#brandVibe').value }), renderBrand);
  bind('#genBlog', '#blogOut', () => api('/api/ai/blog', ctx({ topic: $('#blogTopic').value.trim() })), renderBlog);
  bind('#genEmail', '#emailOut', () => api('/api/ai/email', ctx({ type: $('#emailType').value })), renderEmail);
  bind('#genPricing', '#pricingOut', () => api('/api/ai/pricing', ctx({ cost: $('#priceCost').value })), renderPricing);
  bind('#genUpsell', '#upsellOut', () => api('/api/ai/upsell', ctx({})), renderUpsell);
  bind('#genForecast', '#forecastOut', () => api('/api/ai/forecast?days=30'), renderForecast);
  bind('#genLinkbio', '#linkbioOut', () => api('/api/ai/linkbio', ctx({})), renderLinkbio);
  $('#genSentiment').addEventListener('click', runSentiment);
}
function bind(btn, out, call, render) {
  $(btn).addEventListener('click', async () => {
    const o = $(out); o.innerHTML = spinner('Working…');
    const r = await call();
    if (r && r.error) { o.innerHTML = retry('Failed', () => $(btn).click()); return; }
    o.innerHTML = render(r);
  });
}
function renderBrand(r) {
  return `<div style="margin:10px 0"><span class="mono" style="background:${(r.palette||[])[0]}">${esc(r.monogram)}</span>
    ${(r.palette||[]).map(c => `<span class="swatch" style="background:${esc(c)}"></span>`).join('')}</div>
    <div class="chips">${(r.names||[]).map(n => '<span class="chip">' + esc(n) + '</span>').join('')}</div>
    <p class="hint">Taglines:</p><ul>${(r.taglines||[]).map(t => '<li>' + esc(t) + '</li>').join('')}</ul>
    <p class="hint">Fonts: ${(r.fontPair||[]).map(esc).join(' + ')}</p>`;
}
function renderBlog(r) {
  return `<h4>${esc(r.title)}</h4><p class="hint">${esc(r.intro)}</p>
    <ul>${(r.sections||[]).map(s => '<li>' + esc(s) + '</li>').join('')}</ul>
    <div class="sp-seo"><strong>Slug:</strong> /${esc(r.seo&&r.seo.slug)}<br><strong>Meta:</strong> ${esc(r.seo&&r.seo.metaDescription)}</div>
    <div class="engine-badge">Engine: ${esc(r.engine||'on-device')}</div>`;
}
function renderEmail(r) {
  return (r.emails||[]).map(e => `<div class="email-item"><div class="subj">Day ${e.day}: ${esc(e.subject)}</div><div class="body">${esc(e.body)}</div></div>`).join('');
}
function renderPricing(r) {
  return (r.tiers||[]).map(t => `<div class="tier ${t.recommended?'reco':''}"><span><strong>${esc(t.name)}</strong><br><span class="hint">${esc(t.desc)}</span></span><span class="p">${esc(r.currency)}${t.price}</span></div>`).join('')
    + `<p class="hint">Strategy: ${esc(r.strategy)} · ${esc(r.psychPricing)}</p>`;
}
function renderUpsell(r) {
  return `<div class="email-item"><div class="subj">Order bump</div><div class="body">${esc(r.orderBump)}</div></div>
    <div class="email-item"><div class="subj">${esc(r.bundle&&r.bundle.title)} (save ${esc(r.bundle&&r.bundle.savings)})</div>
    <div class="body">${((r.bundle&&r.bundle.includes)||[]).map(esc).join(' + ')}</div></div>
    <div class="email-item"><div class="subj">Post-purchase</div><div class="body">${esc(r.postPurchase)}</div></div>`;
}
function renderForecast(r) {
  const h = r.history||{}, p = r.projection||{};
  return `<div class="feed-stat">${h.orders} orders · $${h.revenue} revenue · avg $${h.avgOrder}</div>
    <p>Trend: <strong>${esc(r.trend)}</strong></p>
    <p>Projected next ${p.days} days: <span class="nps">$${p.estRevenue}</span></p>
    <p class="hint">${esc(p.note)}</p>`;
}
function renderLinkbio(r) {
  return `<p><strong>${esc(r.handle)}</strong> · theme: ${esc(r.theme)}</p><p class="hint">${esc(r.bio)}</p>
    ${(r.buttons||[]).map(b => `<div class="email-item"><div class="subj">${esc(b.label)}</div></div>`).join('')}`;
}
async function runSentiment() {
  const o = $('#sentimentOut'); const raw = $('#reviewText').value.trim();
  if (!raw) return toast('Paste some reviews first');
  o.innerHTML = spinner('Analysing…');
  const r = await api('/api/ai/sentiment', { reviews: raw.split(/\n+/) });
  if (r.error) { o.innerHTML = retry('Failed', runSentiment); return; }
  let neural = '';
  if ($('#useNeural').checked && window.NASVision && window.NASVision.sentiment) {
    const enh = await window.NASVision.sentiment(raw.split(/\n+/), m => o.firstChild && (o.innerHTML = spinner(m)));
    if (enh) neural = '<div class="engine-badge">Neural model confirmed ' + enh.agree + '/' + enh.total + ' labels</div>';
  }
  const s = r.summary || {};
  o.innerHTML = `<div class="feed-stat">NPS-style score: <span class="nps">${s.nps}</span> · ${s.positive}👍 ${s.negative}👎 ${s.neutral}😐</div>
    ${(r.scored||[]).map(x => `<div class="senti"><span>${esc(x.text)}</span><span class="${x.sentiment}">${esc(x.sentiment)}</span></div>`).join('')}
    <p class="hint">${esc(r.insight)}</p>${neural}`;
}

// ---- AI WORKBENCH (infinite features) ----
function renderWorkbench(r) {
  // Pretty-print any engine result (strip internal _ keys, lists, strings)
  const keys = Object.keys(r).filter(k => !k.startsWith('_'));
  const parts = [];
  for (const k of keys) {
    const v = r[k];
    let block = '';
    if (Array.isArray(v)) {
      block = `<div class="hint">${esc(k)}:</div>` + v.map(item => {
        if (typeof item === 'string') return '<div class="email-item"><div class="body">' + esc(item) + '</div></div>';
        if (item && typeof item === 'object') return '<div class="email-item"><div class="body">' + esc(JSON.stringify(item)) + '</div></div>';
        return '<div class="email-item">' + esc(String(item)) + '</div>';
      }).join('');
    } else if (typeof v === 'object' && v) {
      block = `<div class="hint">${esc(k)}:</div><div class="email-item"><div class="body">` + Object.entries(v).map(([a, b]) => esc(a) + ': ' + esc(typeof b === 'object' ? JSON.stringify(b) : b)).join(' · ') + '</div></div>';
    } else {
      block = `<div class="email-item"><div class="subj">${esc(k)}</div><div class="body">${esc(v)}</div></div>`;
    }
    parts.push(block);
  }
  const engine = r._engine ? `<div class="engine-badge">Engine: ${esc(r._label || r._engine)} · ${esc(r._mode || 'on-device')}</div>` : '';
  return parts.join('') + engine;
}
async function initWorkbench() {
  const list = await api('/api/ai/workbench');
  if (list && list.groups) {
    const sel = $('#wbEngine'); sel.innerHTML = '';
    $('#wbCount').textContent = list.count;
    for (const [group, engines] of Object.entries(list.groups)) {
      const og = document.createElement('optgroup'); og.label = group;
      engines.forEach(e => { const o = document.createElement('option'); o.value = e.key; o.textContent = e.label; og.appendChild(o); });
      sel.appendChild(og);
    }
    // Build a clickable grid too
    const grid = $('#wbGrid'); grid.innerHTML = '';
    for (const [group, engines] of Object.entries(list.groups)) {
      const head = document.createElement('div'); head.style.gridColumn = '1 / -1'; head.style.fontWeight = '700'; head.style.color = 'var(--mut)'; head.textContent = group; grid.appendChild(head);
      engines.forEach(e => {
        const c = document.createElement('div'); c.className = 'card'; c.style.cursor = 'pointer';
        c.innerHTML = `<h3 style="font-size:14px">${esc(e.label)}</h3><p class="hint" style="font-size:12px">${e.inputs.join(', ') || 'no input needed'}</p>`;
        c.onclick = () => { sel.value = e.key; $('#wbName').focus(); };
        grid.appendChild(c);
      });
    }
  }
  $('#wbRun').addEventListener('click', async () => {
    const engine = $('#wbEngine').value;
    const input = { name: $('#wbName').value.trim(), category: $('#wbCategory').value.trim(), caption: $('#wbCaption').value.trim(), audience: $('#wbAudience').value.trim() };
    const o = $('#wbOut'); o.innerHTML = spinner('Running ' + engine + '…');
    try {
      const r = await api('/api/ai/run', { engine, input });
      if (r && r.error) { o.innerHTML = retry('Failed: ' + r.error, () => $('#wbRun').click()); return; }
      o.innerHTML = renderWorkbench(r);
    } catch (e) {
      o.innerHTML = '<div class="email-item"><div class="body">' + esc((e && e.message) || 'Error') + '</div></div>';
    }
  });
}

// ---- GITHUB ----
async function loadGhRecent() {
  const r = await api('/api/gh/recent'); const el = $('#ghRecent');
  if (!r || !r.length) { el.innerHTML = '<p class="hint">No repos imported yet.</p>'; return; }
  el.innerHTML = `<div class="feed-stat">${r.length} imported</div>` + r.map(x => `<div class="feed-item">
    <strong>${esc(x.full_name)}</strong><br><span class="hint">★${x.stars} · ${esc(x.language || '—')}</span>
    <a href="${esc(x.url)}" target="_blank" style="color:var(--accent)">open ↗</a></div>`).join('');
}
async function initGithub() {
  $('#ghAnalyze').addEventListener('click', async () => {
    const repo = $('#ghRepo').value.trim();
    if (!repo) return toast('Enter owner/repo');
    const o = $('#ghOut'); o.innerHTML = spinner('Importing ' + repo + ' & generating copy…');
    const r = await api('/api/gh/analyze', { repo, audience: $('#ghAudience').value.trim() });
    if (r.error) { o.innerHTML = retry('Failed: ' + r.error, () => $('#ghAnalyze').click()); return; }
    const store = r.store || {}, tag = r.tagline || {}, pitch = r.pitch || {}, seo = r.seo || {}, dom = r.domain || {}, swot = r.competitor || {};
    o.innerHTML = `
      <div class="feed-stat">✓ ${esc(r.repo && r.repo.fullName)} · ★${esc(r.repo && r.repo.stars)} · ${esc(r.repo && r.repo.language)}</div>
      <div class="email-item"><div class="subj">Landing hero</div><div class="body">${esc(store.hero)} — ${esc(store.sub)}</div></div>
      <div class="email-item"><div class="subj">Tagline</div><div class="body">${esc((tag.slogans||[])[0])}</div></div>
      <div class="email-item"><div class="subj">Elevator pitch</div><div class="body">${esc(pitch.pitch)}</div></div>
      <div class="email-item"><div class="subj">SEO keywords</div><div class="body">${((seo.longTail||[]).slice(0,6)).map(esc).join(', ')}</div></div>
      <div class="email-item"><div class="subj">Domain idea</div><div class="body">${esc((dom.suggestions||[])[0] && (dom.suggestions[0].domain))}</div></div>
      <div class="email-item"><div class="subj">Your edge</div><div class="body">${((swot.advantages||[]).slice(0,2)).map(esc).join(' · ')}</div></div>
      <p class="hint">Engine: ${esc(r.engine || 'on-device')} · all generated from the repo README, free.</p>`;
  });
  $('#ghImport').addEventListener('click', async () => {
    const repo = $('#ghRepo').value.trim();
    if (!repo) return toast('Enter owner/repo');
    const r = await api('/api/gh/import', { repo, audience: $('#ghAudience').value.trim() });
    if (r.ok) { toast('Saved ' + r.imported.fullName); loadGhRecent(); }
    else toast(r.error || 'Import failed');
  });
  loadGhRecent();
}

window.openCheckout = openCheckout; window.createEvent = createEvent;
document.addEventListener('DOMContentLoaded', () => {
  $$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
  initBuilder(); initAds(); initContent(); initCommunity(); initPayments(); initTools();
  initWorkbench(); initGithub();
  initEngineBadge(); loadFeed();
});
