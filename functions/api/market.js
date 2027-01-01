// Cloudflare Pages Function: /api/market
// Proxies Twelve Data (gold/forex) and Binance (crypto) so API keys stay server-side.
// GET /api/market?symbol=XAUUSD&interval=15m&outputsize=300&type=candles
// GET /api/market?symbol=XAUUSD&type=price

const TD_BASE = 'https://api.twelvedata.com'
const BINANCE_BASE = 'https://api.binance.com'

const CRYPTO = new Set(['BTCUSDT'])

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: cors() })
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url)
  const symbol = url.searchParams.get('symbol') || 'XAUUSD'
  const interval = url.searchParams.get('interval') || '15m'
  const outputsize = Math.min(Number(url.searchParams.get('outputsize')) || 300, 1000)
  const type = url.searchParams.get('type') || 'candles'

  try {
    if (CRYPTO.has(symbol)) {
      return await binanceResponse(symbol, interval, outputsize, type)
    }
    return await twelveDataResponse(context, symbol, interval, outputsize, type)
  } catch (err) {
    return json({ error: err.message || 'Upstream request failed' }, 502)
  }
}

async function binanceResponse(symbol, interval, outputsize, type) {
  if (type === 'price') {
    const res = await fetch(`${BINANCE_BASE}/api/v3/ticker/price?symbol=${symbol}`)
    if (!res.ok) throw new Error(`Binance HTTP ${res.status}`)
    const data = await res.json()
    return json({ source: 'binance', price: Number(data.price) })
  }
  const res = await fetch(
    `${BINANCE_BASE}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${outputsize}`,
  )
  if (!res.ok) throw new Error(`Binance HTTP ${res.status}`)
  const raw = await res.json()
  const candles = raw.map((k) => ({
    time: Math.floor(k[0] / 1000),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[5]),
  }))
  return json({ source: 'binance', candles })
}

async function twelveDataResponse(context, symbol, interval, outputsize, type) {
  const apiKey = context.env.TWELVEDATA_API_KEY
  if (!apiKey) {
    return json({ error: 'TWELVEDATA_API_KEY not configured on the server', source: 'demo' }, 503)
  }
  const tdSymbol = symbol.replace(/([A-Z]{3})([A-Z]{3})$/, '$1/$2') // XAUUSD -> XAU/USD
  // Twelve Data's interval vocabulary differs from Binance's (15m -> 15min).
  const TD_INTERVAL = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h' }
  const tdInterval = TD_INTERVAL[interval] || interval

  // The free tier allows 8 credits/minute while the UI polls every 5s, so collapse
  // repeats with a short-lived cache. Workers KV when bound to ZONEX_CACHE, else an
  // in-isolate map that still helps bursts of concurrent requests on one worker.
  const cacheKey = `td:${type}:${tdSymbol}:${tdInterval}:${outputsize}`
  const TTL_SECONDS = 20
  const memo = globalThis.__tdCache || (globalThis.__tdCache = new Map())

  const readCache = async () => {
    if (context.env.ZONEX_CACHE) {
      const hit = await context.env.ZONEX_CACHE.get(cacheKey, 'json')
      if (hit) return hit
    }
    const local = memo.get(cacheKey)
    return local && Date.now() - local.at < TTL_SECONDS * 1000 ? local.value : null
  }
  const writeCache = async (value) => {
    memo.set(cacheKey, { at: Date.now(), value })
    if (context.env.ZONEX_CACHE) {
      await context.env.ZONEX_CACHE.put(cacheKey, JSON.stringify(value), { expirationTtl: TTL_SECONDS })
    }
  }

  const cachedPayload = await readCache()
  if (cachedPayload) return json(cachedPayload)

  if (type === 'price') {
    const res = await fetch(`${TD_BASE}/quote?symbol=${encodeURIComponent(tdSymbol)}&apikey=${encodeURIComponent(apiKey)}`)
    const data = await res.json()
    if (data.status === 'error') throw new Error(data.message || 'Twelve Data error')
    const payload = { source: 'twelvedata', price: Number(data.close) }
    await writeCache(payload)
    return json(payload)
  }

  const res = await fetch(
    `${TD_BASE}/time_series?symbol=${encodeURIComponent(tdSymbol)}&interval=${tdInterval}` +
      `&outputsize=${outputsize}&apikey=${encodeURIComponent(apiKey)}`,
  )
  const data = await res.json()
  if (data.status === 'error') throw new Error(data.message || 'Twelve Data error')
  const candles = (data.values || [])
    .map((v) => ({
      time: Math.floor(new Date(v.datetime).getTime() / 1000),
      open: Number(v.open),
      high: Number(v.high),
      low: Number(v.low),
      close: Number(v.close),
      volume: Number(v.volume) || 0,
    }))
    .sort((a, b) => a.time - b.time)
  const payload = { source: 'twelvedata', candles }
  await writeCache(payload)
  return json(payload)
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors() },
  })
}