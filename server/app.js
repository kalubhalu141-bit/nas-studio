// server/app.js — shared Express app (one source of truth for local + Vercel).
const express = require('express');
const path = require('path');
const ai = require('./ai');
const ai2 = require('./ai2');
const ai3 = require('./ai3');
const gh = require('./gh');
const store = require('./store');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (req, res) => res.json({ ok: true, storage: store.isSqlite() ? 'sqlite' : 'memory' }));
  app.get('/api/ai/engines', (req, res) => res.json(ai.engineStatus()));

  // ---- Step 2: AI builds your store (from photo caption + details) ----
  app.post('/api/ai/store', async (req, res) => {
    try { res.json(await ai.storeAI(req.body || {})); }
    catch (e) { res.json({ error: e.message, ...ai.buildStore(req.body || {}) }); }
  });

  // ---- Magic Ads ----
  app.post('/api/ai/ads', (req, res) => {
    try { res.json(ai.buildAds(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ---- Magic Content ----
  app.post('/api/ai/content', (req, res) => {
    try { res.json(ai.buildContent(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ---- Community ideas ----
  app.post('/api/ai/community', (req, res) => {
    try { res.json(ai.buildCommunity(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ---- Persist a store ----
  app.post('/api/stores', (req, res) => {
    const { name = 'Untitled', category = '', data = {} } = req.body || {};
    const row = store.insert('stores', { name, category, data: JSON.stringify(data) });
    res.json(row);
  });
  app.get('/api/stores', (req, res) => {
    res.json(store.all('stores').map(s => ({ ...s, data: safeParse(s.data) })));
  });
  app.get('/api/stores/:id', (req, res) => {
    const s = store.get('stores', req.params.id);
    if (!s) return res.status(404).json({ error: 'not found' });
    res.json({ ...s, data: safeParse(s.data) });
  });

  // ---- Zero Link checkout (0% fees, demo) ----
  app.post('/api/checkout', (req, res) => {
    const { store_id = 0, product = 'Item', buyer = '', email = '', amount = 0 } = req.body || {};
    if (!buyer || !email) return res.status(400).json({ error: 'buyer and email required' });
    const order = store.insert('orders', { store_id, product, buyer, email, amount: +amount || 0, status: 'paid' });
    res.json({ ok: true, order, fee: 0, message: 'Payment accepted with 0% platform fees.' });
  });
  app.get('/api/orders', (req, res) => res.json(store.all('orders', req.query.store_id ? 'store_id' : null, req.query.store_id)));

  // ---- Community feed: members + events ----
  app.post('/api/members', (req, res) => {
    const { store_id = 0, name = '', email = '' } = req.body || {};
    if (!email) return res.status(400).json({ error: 'email required' });
    res.json(store.insert('members', { store_id, name, email }));
  });
  app.get('/api/members', (req, res) => res.json(store.all('members', req.query.store_id ? 'store_id' : null, req.query.store_id)));
  app.post('/api/events', (req, res) => {
    const { store_id = 0, title = '', type = 'Event', whenAt = '' } = req.body || {};
    res.json(store.insert('events', { store_id, title, type, whenAt }));
  });
  app.get('/api/events', (req, res) => res.json(store.all('events', req.query.store_id ? 'store_id' : null, req.query.store_id)));

  // ---- Competitor-parity Studio Tools (ai2) ----
  app.post('/api/ai/brand', (req, res) => { try { res.json(ai2.brandKit(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/blog', async (req, res) => { try { res.json(await ai2.blogPost(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/email', (req, res) => { try { res.json(ai2.emailCampaign(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/pricing', (req, res) => { try { res.json(ai2.pricingAdvisor(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/sentiment', (req, res) => { try { res.json(ai2.reviewSentiment(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/upsell', (req, res) => { try { res.json(ai2.upsell(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.post('/api/ai/linkbio', (req, res) => { try { res.json(ai2.linkInBio(req.body || {})); } catch (e) { res.status(500).json({ error: e.message }); } });
  // forecast pulls REAL order history from the store
  app.get('/api/ai/forecast', (req, res) => {
    try { const orders = store.all('orders', req.query.store_id ? 'store_id' : null, req.query.store_id);
      res.json(ai2.salesForecast({ orders, days: +req.query.days || 30 })); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ---- "Infinite Features" AI Workbench (ai3) ----
  app.get('/api/ai/workbench', (req, res) => res.json(ai3.listEngines()));
  app.post('/api/ai/run', (req, res) => {
    try { const { engine, input = {} } = req.body || {};
      if (!engine) return res.status(400).json({ error: 'engine key required', available: ai3.engineCount });
      res.json(ai3.runEngine(engine, input)); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ---- GitHub repo import + analyze (free, no auth for public repos) ----
  app.post('/api/gh/import', async (req, res) => {
    try {
      const spec = (req.body && req.body.repo) || '';
      const imported = await gh.importRepo(spec);
      const row = store.insert('ghrepos', { repo: imported.repo, full_name: imported.fullName, url: imported.url, stars: imported.stars, language: imported.language, data: JSON.stringify(imported) });
      res.json({ ok: true, imported, id: row.id });
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.post('/api/gh/analyze', async (req, res) => {
    try {
      const spec = (req.body && req.body.repo) || '';
      const imported = await gh.importRepo(spec);
      res.json(gh.analyzeRepo(imported, req.body || {}));
    } catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.get('/api/gh/recent', (req, res) => res.json(store.all('ghrepos').map(r => ({ ...r, data: safeParse(r.data) }))));

  return app;
}

function safeParse(s) { try { return JSON.parse(s); } catch (e) { return {}; } }

module.exports = { createApp };
