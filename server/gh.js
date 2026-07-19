// server/gh.js — GitHub repo import + analyze (no auth needed for public repos;
// uses GITHUB_TOKEN env if present to raise the rate limit). Turns any repo into
// store / landing / marketing copy using the free on-device engines.
const https = require('https');
const ai3 = require('./ai3');

const GH_TOKEN = process.env.GITHUB_TOKEN || process.env.GITHUB_TOKEN_GH || '';

function ghGet(path, depth) {
  depth = depth || 0;
  return new Promise((resolve, reject) => {
    const headers = { 'User-Agent': 'NAS-Studio', 'Accept': 'application/vnd.github+json' };
    if (GH_TOKEN) headers['Authorization'] = 'Bearer ' + GH_TOKEN;
    const req = https.request({ host: 'api.github.com', path, method: 'GET', headers }, (res) => {
      // Follow redirects (301/302) — GitHub renames return 301 to new path
      if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location && depth < 3) {
        let loc = res.headers.location;
        let next = loc.startsWith('http') ? loc.replace(/^https?:\/\/api\.github\.com/, '') : loc;
        res.resume();
        return resolve(ghGet(next, depth + 1));
      }
      let b = ''; res.on('data', c => b += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, json: b ? JSON.parse(b) : null, raw: b }); }
        catch (e) { resolve({ status: res.statusCode, json: null, raw: b }); }
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('TIMEOUT')));
    req.end();
  });
}

function parseRepo(spec) {
  // accept "owner/repo", full URL, or "github.com/owner/repo"
  let s = (spec || '').toString().trim();
  s = s.replace(/^https?:\/\//, '').replace(/^github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
  const m = s.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (!m) throw new Error('Please provide a repo as owner/name (e.g. kalubhalu141-bit/nas-studio).');
  return { owner: m[1], repo: m[2] };
}

async function importRepo(spec) {
  const { owner, repo } = parseRepo(spec);
  const meta = await ghGet(`/repos/${owner}/${repo}`);
  if (meta.status !== 200 || !meta.json) throw new Error('Repo not found (' + meta.status + '). Check the name or try a public repo.');
  const m = meta.json;
  const readme = await ghGet(`/repos/${owner}/${repo}/readme`).catch(() => ({ json: null }));
  let readmeText = '';
  if (readme.json && readme.json.content) {
    try { readmeText = Buffer.from(readme.json.content, 'base64').toString('utf8'); } catch (e) {}
  }
  const contents = await ghGet(`/repos/${owner}/${repo}/contents`).catch(() => ({ json: [] }));
  const files = (Array.isArray(contents.json) ? contents.json : []).map(f => ({ name: f.name, type: f.type, size: f.size }));
  // Trim README to a useful chunk for copy generation
  const readmeChunk = (readmeText || '')
    .replace(/<[^>]+>/g, ' ')                       // strip HTML tags
    .replace(/```[\s\S]*?```/g, ' ')               // strip code blocks
    .replace(/!\[[^\[\]]*\]\([^)]*\)/g, ' ')        // strip images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')        // links -> text
    .replace(/^[\s>]*#+\s?.*$/gm, ' ')             // strip headings
    .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1') // bold/italic
    .replace(/`([^`]+)`/g, '$1')                    // inline code
    .replace(/\|[^|\n]+\|/g, ' ')                   // table rows
    .replace(/Table of contents[\s\S]*(?=\n\n)/i, ' ') // drop TOC block
    .replace(/[\s]{2,}/g, ' ').trim().slice(0, 1000);
  return {
    repo: `${owner}/${repo}`,
    fullName: m.full_name,
    description: m.description || '',
    topics: m.topics || [],
    language: m.language || '',
    stars: m.stargazers_count || 0,
    url: m.html_url,
    readmeText: readmeChunk,
    readmeLen: (readmeText || '').length,
    fileCount: files.length,
    files: files.slice(0, 40)
  };
}

// Build marketing copy from a repo using the free on-device engines.
function analyzeRepo(imported, extra) {
  const name = (imported.fullName || imported.repo || 'My Repo').split('/').pop();
  const category = (imported.topics && imported.topics[0]) || imported.language || 'software';
  const caption = (imported.description || '') + ' ' + (imported.readmeText || '').slice(0, 400);
  const audience = (extra && extra.audience) || 'developers and builders';
  const base = { name, category, caption, audience };
  const out = {};
  out.store = ai3.runEngine('landing_copy', base);          // hero + sections
  out.tagline = ai3.runEngine('slogan_gen', base);
  out.pitch = ai3.runEngine('elevator_pitch', base);
  out.seo = ai3.runEngine('seo_keywords', Object.assign({ name, category, caption }, extra || {}));
  out.social = ai3.runEngine('twitter_thread', base);
  out.domain = ai3.runEngine('domain_gen', base);
  out.competitor = ai3.runEngine('competitor_scan', base);
  out.persona = ai3.runEngine('persona_gen', base);
  out.repo = { fullName: imported.fullName, url: imported.url, stars: imported.stars, language: imported.language, topics: imported.topics };
  out.engine = 'on-device';
  return out;
}

module.exports = { importRepo, analyzeRepo, parseRepo, engineCount: ai3.engineCount };
