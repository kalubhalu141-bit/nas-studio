# NAS Studio

Turn a single photo into a full storefront, ads, content, community and 0%-fee payments — powered by **free on-device AI, no API keys**.

NAS Studio is a [nas.com](https://nas.com)-style AI storefront builder. Upload a product photo (or describe it), and the on-device AI generates your store page, ad campaigns, a content calendar, community ideas, and a 0%-fee checkout — plus an "AI Workbench" of 60+ free copy/brand/growth engines and a **GitHub repo → store** generator.

## Features

- **① Build Store** — photo → AI vision caption → full storefront copy, bullets, SEO, palette.
- **✦ Magic Ads** — platform-ready ad variants (Instagram, Facebook, TikTok, Google) + targeting.
- **✦ Magic Content** — a 7/14/30-day social content calendar.
- **✦ Community** — event/challenge ideas + a members feed you own.
- **✦ Zero Link** — accept payments with **0% platform fees** (demo checkout, real persistence).
- **✦ Studio Tools** — brand kit, SEO blog, email campaigns, pricing advisor, review sentiment, upsell/bundles, sales forecast (from real order history), link-in-bio.
- **★ AI Workbench** — 63 free on-device engines (social, commerce, brand, ads, growth, market research, custom copy). Pick an engine, type a product, get instant copy.
- **◆ GitHub** — paste any `owner/repo`, and NAS Studio imports its README + metadata and generates store/landing/tagline/pitch/SEO/domain copy from it. Free, no auth for public repos.

## AI model

All generators are **deterministic and on-device** — they read your product name, category, caption and audience and compose fresh, input-driven copy every time. There are **no API keys required**. Optionally, if you set `OPENROUTER_API_KEY` or `HF_TOKEN` in `.env.local`, the store/brand/blog generators will chain a free LLM for an extra pass (the on-device generator is always the fallback). Browser-side vision (photo captioning) and neural review sentiment use [transformers.js](https://github.com/huggingface/transformers.js) in the browser.

## Run locally

```bash
npm install
npm start            # serves http://localhost:4980
# or: PORT=4980 node index.js
```

Requires Node 18+. Uses `better-sqlite3` for persistence locally; falls back to in-memory storage automatically on serverless (e.g. Vercel) where the native module isn't available.

## Deploy to Vercel

The repo is already wired for Vercel (`vercel.json` + `api/index.js` serverless entry). Import the repo in Vercel and deploy — no build step needed.

## API

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | health + storage mode |
| GET | `/api/ai/engines` | engine status |
| POST | `/api/ai/store` | build a store from photo details |
| POST | `/api/ai/ads` `/api/ai/content` `/api/ai/community` | ad / content / community generators |
| GET | `/api/ai/workbench` | list the 63 workbench engines |
| POST | `/api/ai/run` | run any workbench engine `{ engine, input }` |
| POST | `/api/gh/import` | import a GitHub repo (persists) |
| POST | `/api/gh/analyze` | generate store copy from a repo `{ repo }` |
| GET | `/api/gh/recent` | recently imported repos |
| POST | `/api/stores` `GET /api/stores` | persist / list stores |
| POST | `/api/checkout` `GET /api/orders` | 0%-fee checkout + order history |
| POST | `/api/members` `/api/events` | community feed |

## Tech

- **Backend:** Node.js + Express 5, `better-sqlite3` (optional).
- **Frontend:** vanilla HTML/CSS/JS, transformers.js (browser vision).
- **AI:** 100% free, on-device, no paid APIs. Optional free-LLM chain.

## License

MIT
