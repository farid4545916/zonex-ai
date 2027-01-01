// Cloudflare Pages Function: /api/market
// Proxies Twelve Data (gold/forex) and Binance Vision / Bybit (crypto) so API keys stay server-side.

const TD_BASE = 'https://api.twelvedata.com'
const BINANCE_VISION_BASE = 'https://binance.vision'
const BYBIT_BASE = 'https://bybit.com'

const CRYPTO = new Set(['BTCUSDT', 'ETHUSDT', 'SOLUSDT'])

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
      return await cryptoResponse(symbol, interval, outputsize, type)
    }
    return await twelveDataResponse(context, symbol, interval, outputsize, type)
  } catch (err) {
    return json({ error: err.message || 'Upstream request failed' }, 502)
  }
}

async function cryptoResponse(symbol, interval, outputsize, type) {
  // 1. Tentative via Binance Data Vision (pas de blocage géographique US/Cloudflare)
  try {
    if (type === 'price') {
      const res = await fetch(`${BINANCE_VISION_BASE}/api/v3/ticker/price?symbol=${symbol}`)
      if (res.ok) {
        const data = await res.json()
        return json({ source: 'binance', price: Number(data.price) })
      }
    } else {
      const res = await fetch(
        `${BINANCE_VISION_BASE}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${outputsize}`,
      )
      if (res.ok) {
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
    }
  } catch (_) {
    // Fallback automatique vers Bybit si Binance Vision échoue
  }

  // 2. Fallback via Bybit API v5
  const BYBIT_INTERVAL = { '5m': '5', '15m': '15', '1h': '60', '4h': '240' }
  const bybitInterval = BYBIT_INTERVAL[interval] || '15'

  if (type === 'price') {
    const res = await fetch(`${BYBIT_BASE}/v5/market/tickers?category=spot&symbol=${symbol}`)
    if (!res.ok) throw new Error(`Bybit HTTP ${res.status}`)
    const data = await res.json()
    const price = Number(data?.result?.list?.[0]?.lastPrice)
    if (!price) throw new Error('Bybit price missing')
    return json({ source: 'bybit', price })
  }

  const res = await fetch(
    `${BYBIT_BASE}/v5/market/kline?category=spot&symbol=${symbol}&interval=${bybitInterval}&limit=${outputsize}`,
  )
  if (!res.ok) throw new Error(`Bybit HTTP ${res.status}`)
  const data = await res.json()
  const list = data?.result?.list || []
  const candles = list
    .map((k) => ({
      time: Math.floor(Number(k[0]) / 1000),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }))
    .sort((a, b) => a.time - b.time)

  return json({ source: 'bybit', candles })
}

async function twelveDataResponse(context, symbol, interval, outputsize, type) {
  const apiKey = context.env.TWELVEDATA_API_KEY
  if (!apiKey) {
    return json({ error: 'TWELVEDATA_API_KEY not configured on the server', source: 'demo' }, 503)
  }
  const tdSymbol = symbol.replace(/([A-Z]{3})([A-Z]{3})$/, '$1/$2')
  const TD_INTERVAL = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h' }
  const tdInterval = TD_INTERVAL[interval] || interval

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
