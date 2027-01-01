import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// ── Local dev shim for the Cloudflare Pages Functions ──────────────────────────
// In production /api/* is served by functions/api/*.js on Cloudflare, where the
// keys come from context.env. Under `vite dev` there is no Functions runtime, so
// this middleware mirrors those two routes using the .env values. It never ships
// to the browser: only the running server sees the keys.
function pagesFunctionsDev() {
  const TD_BASE = 'https://api.twelvedata.com'
  const BINANCE_BASE = 'https://api.binance.com'
  const GEMINI_MODEL = 'gemini-3.5-flash-lite'
  const CRYPTO = new Set(['BTCUSDT'])

  // Twelve Data's free tier allows 8 credits/minute, while the UI polls every 5s.
  // A short response cache collapses those repeats into one upstream call.
  const cache = new Map()
  const CACHE_TTL_MS = 20000
  function cached(key, producer) {
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return Promise.resolve(hit.value)
    return producer().then((value) => {
      cache.set(key, { at: Date.now(), value })
      return value
    })
  }

  const SYSTEM_PROMPT =
    'You are a disciplined Smart Money Concepts trading analyst. Reply ONLY with JSON: ' +
    '{"bias":"bullish|bearish","entry":number,"stopLoss":number,"takeProfit":number,' +
    '"zones":[{"kind":"demand|supply","low":number,"high":number,"note":string}],' +
    '"explanation":string}. Use the supplied candles actual price scale. ' +
    'Place stop-loss beyond the nearest invalidating swing and target at least 1:2 risk-reward.'

  function send(res, body, status = 200) {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  }

  function readBody(req) {
    return new Promise((resolve) => {
      let raw = ''
      req.on('data', (c) => (raw += c))
      req.on('end', () => {
        try {
          resolve(raw ? JSON.parse(raw) : {})
        } catch {
          resolve({})
        }
      })
    })
  }

  // Strip optional ```json fences some models wrap output in.
  function extractJson(text) {
    let s = String(text || '').trim()
    const fence = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
    if (fence) s = fence[1].trim()
    if (!s.startsWith('{')) {
      const open = s.indexOf('{')
      const close = s.lastIndexOf('}')
      if (open !== -1 && close > open) s = s.slice(open, close + 1)
    }
    return JSON.parse(s)
  }

  async function handleMarket(url, query, env, res) {
    const symbol = query.get('symbol') || 'XAUUSD'
    const interval = query.get('interval') || '15m'
    const type = query.get('type') || 'candles'
    const size = Math.min(Number(query.get('outputsize')) || 300, 1000)

    if (CRYPTO.has(symbol)) {
      if (type === 'price') {
        const r = await fetch(`${BINANCE_BASE}/api/v3/ticker/price?symbol=${symbol}`)
        if (!r.ok) return send(res, { error: `Binance HTTP ${r.status}` }, 502)
        const j = await r.json()
        return send(res, { source: 'binance', price: Number(j.price) })
      }
      const r = await fetch(
        `${BINANCE_BASE}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${size}`,
      )
      if (!r.ok) return send(res, { error: `Binance HTTP ${r.status}` }, 502)
      const rows = await r.json()
      return send(res, {
        source: 'binance',
        candles: rows.map((k) => ({
          time: Math.floor(k[0] / 1000),
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Number(k[5]),
        })),
      })
    }

    const apiKey = env.VITE_TWELVEDATA_API_KEY
    if (!apiKey) return send(res, { error: 'Twelve Data key not configured' }, 503)
    // Twelve Data wants slashed FX/metals symbols (XAU/USD, EUR/USD) and its own
    // interval vocabulary (5min / 15min / 1h / 4h), unlike Binance's 5m / 15m.
    const TD_MAP = { XAUUSD: 'XAU/USD', EURUSD: 'EUR/USD' }
    const TD_INTERVAL = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h' }
    const tdSymbol = TD_MAP[symbol] || symbol
    const tdInterval = TD_INTERVAL[interval] || interval
    const cacheKey = `td:${type}:${tdSymbol}:${tdInterval}:${size}`

    const payload = await cached(cacheKey, async () => {
      const lookup =
        type === 'price'
          ? `${TD_BASE}/quote?symbol=${encodeURIComponent(tdSymbol)}&apikey=${encodeURIComponent(apiKey)}`
          : `${TD_BASE}/time_series?symbol=${encodeURIComponent(tdSymbol)}&interval=${tdInterval}` +
            `&outputsize=${size}&apikey=${encodeURIComponent(apiKey)}`

      const r = await fetch(lookup)
      const j = await r.json().catch(() => ({}))
      if (j.status === 'error') throw new Error(j.message || 'Twelve Data error')

      if (type === 'price') return { source: 'twelvedata', price: Number(j.close) }

      return {
        source: 'twelvedata',
        candles: (j.values || [])
          .map((v) => ({
            time: Math.floor(new Date(v.datetime).getTime() / 1000),
            open: Number(v.open),
            high: Number(v.high),
            low: Number(v.low),
            close: Number(v.close),
            volume: Number(v.volume) || 0,
          }))
          .sort((a, b) => a.time - b.time),
      }
    })

    return send(res, payload)
  }

  async function handleAnalyze(body, env, res) {
    const apiKey = env.VITE_GEMINI_API_KEY
    if (!apiKey) return send(res, { error: 'Gemini key not configured' }, 503)

    const { prompt = '', symbol = '', candles = [], lang = 'fr' } = body
    if (!Array.isArray(candles) || candles.length === 0) {
      return send(res, { error: 'Missing candles' }, 400)
    }

    const langLine =
      lang === 'en'
        ? ' Write every "note" and the "explanation" in English.'
        : ' Écris chaque "note" et le champ "explanation" en français.'

    const userMsg =
      `${prompt}\n\nSymbol: ${symbol}\nLatest OHLC samples (time,o,h,l,c):\n${JSON.stringify(candles)}`

    const endpoint =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      GEMINI_MODEL +
      ':generateContent?key=' +
      encodeURIComponent(apiKey)

    let upstream
    try {
      upstream = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT + langLine }] },
          contents: [{ role: 'user', parts: [{ text: userMsg }] }],
          generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
        }),
      })
    } catch (err) {
      return send(res, { error: `Gemini unreachable: ${err.message}` }, 502)
    }

    const payload = await upstream.json().catch(() => ({}))
    if (!upstream.ok) {
      return send(
        res,
        { error: `HTTP ${upstream.status} ${upstream.statusText} — ${payload?.error?.message || ''}`.trim() },
        upstream.status >= 500 ? 502 : upstream.status,
      )
    }

    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) return send(res, { error: 'Empty Gemini response (no candidates)' }, 502)

    try {
      return send(res, { model: GEMINI_MODEL, plan: extractJson(text) })
    } catch (err) {
      return send(res, { error: `Could not parse model JSON: ${err.message}` }, 502)
    }
  }

  // Mirrors functions/api/payment.js for local dev. Without a NOWPayments key it
  // reports the payment as pending rather than auto-crediting, so the UI flow is
  // exercised honestly offline.
  async function handlePayment(bodyRaw, env, res) {
    let body
    try {
      body = JSON.parse(bodyRaw || '{}')
    } catch {
      return send(res, { error: 'Invalid JSON body' }, 400)
    }
    const packs = { starter: 30, pro: 100, vip: 500 }
    const price = { starter: 12, pro: 29, vip: 79 }
    const credits = packs[body.packId]
    if (!credits) return send(res, { error: 'Unknown pack' }, 400)
    if (!body.txid) return send(res, { error: 'Missing transaction hash (TxID)' }, 400)

    const nowKey = env.VITE_NOWPAYMENTS_API_KEY
    if (nowKey) {
      try {
        const r = await fetch('https://api.nowpayments.io/v1/invoice/' + encodeURIComponent(body.txid.trim()), {
          headers: { 'x-api-key': nowKey },
        })
        if (r.ok) {
          const d = await r.json().catch(() => ({}))
          const paid = ['finished', 'confirmed'].includes(d.pay_status) && Number(d.price_amount || 0) >= price[body.packId] - 0.01
          if (paid) return send(res, { status: 'verified', credits, message: `+${credits} credits unlocked.` })
          return send(res, { status: 'pending', message: 'Payment detected, awaiting confirmation.' })
        }
      } catch (err) {
        console.warn('[pages-functions-dev] NOWPayments lookup failed:', err.message)
      }
    }
    return send(res, { status: 'pending', message: 'Verification pending — TxID recorded.' })
  }

  return {
    name: 'pages-functions-dev',
    // configureServer runs only for the dev server; a production build never
    // touches this, so /api/* stays served by functions/api/*.js on Cloudflare.
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next()
        const env = loadEnv('development', process.cwd(), 'VITE_')
        const url = new URL(req.url, 'http://localhost')
        try {
          if (url.pathname === '/api/market') return await handleMarket(url, url.searchParams, env, res)
          if (url.pathname === '/api/analyze') {
            if (req.method === 'OPTIONS') {
              res.statusCode = 204
              return res.end()
            }
            return await handleAnalyze(await readBody(req), env, res)
          }
          if (url.pathname === '/api/payment') {
            if (req.method === 'OPTIONS') {
              res.statusCode = 204
              return res.end()
            }
            return await handlePayment(await readBody(req), env, res)
          }
          return send(res, { error: `Unknown route ${url.pathname}` }, 404)
        } catch (err) {
          console.error('[pages-functions-dev]', err)
          return send(res, { error: err.message }, 500)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pagesFunctionsDev()],
})