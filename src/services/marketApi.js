// Cloudflare Pages Function: /api/market
// Primary: Finnhub (FINNHUB_API_KEY)
// Fallbacks: Kraken Public API (crypto) & Twelve Data (TWELVEDATA_API_KEY)

const FINNHUB_BASE = 'https://finnhub.io'
const KRAKEN_BASE = 'https://kraken.com'
const TD_BASE = 'https://twelvedata.com'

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
    // 1. Tentative avec Finnhub en priorité
    if (context.env.FINNHUB_API_KEY) {
      try {
        return await finnhubResponse(context.env.FINNHUB_API_KEY, symbol, interval, outputsize, type)
      } catch (_) {
        // Bascule automatique vers les sources de secours si Finnhub limite un endpoint gratuit
      }
    }

    // 2. Secours Crypto sans clé (Kraken US/EU - aucun blocage Cloudflare)
    if (CRYPTO.has(symbol)) {
      return await krakenResponse(symbol, interval, outputsize, type)
    }

    // 3. Secours Or / Forex (Twelve Data)
    return await twelveDataResponse(context, symbol, interval, outputsize, type)
  } catch (err) {
    return json({ error: err.message || 'Upstream request failed' }, 502)
  }
}

async function finnhubResponse(apiKey, symbol, interval, outputsize, type) {
  const FH_SYMBOL = {
    BTCUSDT: 'BINANCE:BTCUSDT',
    XAUUSD: 'OANDA:XAU_USD',
    EURUSD: 'OANDA:EUR_USD',
  }
  const FH_RES = { '5m': '5', '15m': '15', '1h': '60', '4h': '240' }
  const SEC_PER_BAR = { '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 }

  const fhSymbol = FH_SYMBOL[symbol] || symbol
  const isCrypto = CRYPTO.has(symbol)

  if (type === 'price') {
    const res = await fetch(
      `${FINNHUB_BASE}/quote?symbol=${encodeURIComponent(fhSymbol)}&token=${encodeURIComponent(apiKey)}`,
    )
    if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`)
    const data = await res.json()
    if (!data.c || Number(data.c) <= 0) throw new Error('Finnhub quote empty')
    return json({ source: 'finnhub', price: Number(data.c) })
  }

  const resolution = FH_RES[interval] || '15'
  const stepSec = SEC_PER_BAR[interval] || 900
  const to = Math.floor(Date.now() / 1000)
  const from = to - outputsize * stepSec
  const endpoint = isCrypto ? 'crypto/candle' : 'forex/candle'

  const res = await fetch(
    `${FINNHUB_BASE}/${endpoint}?symbol=${encodeURIComponent(fhSymbol)}&resolution=${resolution}&from=${from}&to=${to}&token=${encodeURIComponent(apiKey)}`,
  )
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`)
  const data = await res.json()

  if (data.s !== 'ok' || !Array.isArray(data.t) || data.t.length === 0) {
    throw new Error('Finnhub candles unavailable')
  }

  const candles = data.t.map((time, i) => ({
    time: Number(time),
    open: Number(data.o[i]),
    high: Number(data.h[i]),
    low: Number(data.l[i]),
    close: Number(data.c[i]),
    volume: Number(data.v?.[i]) || 0,
  }))

  return json({ source: 'finnhub', candles })
}

async function krakenResponse(symbol, interval, outputsize, type) {
  const pair = symbol === 'BTCUSDT' ? 'XBTUSDT' : symbol
  const KRAKEN_INT = { '5m': 5, '15m': 15, '1h': 60, '4h': 240 }
  const kInt = KRAKEN_INT[interval] || 15

  if (type === 'price') {
    const res = await fetch(`${KRAKEN_BASE}/Ticker?pair=${pair}`)
    if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`)
    const data = await res.json()
    const firstKey = Object.keys(data.result || {})[0]
    const price = Number(data.result?.[firstKey]?.c?.[0])
    if (!price) throw new Error('Kraken price missing')
    return json({ source: 'kraken', price })
  }

  const res = await fetch(`${KRAKEN_BASE}/OHLC?pair=${pair}&interval=${kInt}`)
  if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`)
  const data = await res.json()
  const firstKey = Object.keys(data.result || {}).find((k) => k !== 'last')
  const raw = (data.result?.[firstKey] || []).slice(-outputsize)

  const candles = raw.map((k) => ({
    time: Number(k[0]),
    open: Number(k[1]),
    high: Number(k[2]),
    low: Number(k[3]),
    close: Number(k[4]),
    volume: Number(k[6]) || 0,
  }))

  return json({ source: 'kraken', candles })
}

async function twelveDataResponse(context, symbol, interval, outputsize, type) {
  const apiKey = context.env.TWELVEDATA_API_KEY
  if (!apiKey) {
    return json({ error: 'No API key configured on the server', source: 'demo' }, 503)
  }
  const tdSymbol = symbol.replace(/([A-Z]{3})([A-Z]{3})$/, '$1/$2')
  const TD_INTERVAL = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h' }
  const tdInterval = TD_INTERVAL[interval] || interval

  const cacheKey = `td:${type}:${tdSymbol}:${tdInterval}:${outputsize}`
  const TTL_SECONDS = 30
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
/** Re-fetch just the most recent candle so the forming bar tracks live price. */
export async function refreshLatestCandle(symbol, tf) {
  const { candles } = await fetchCandles(symbol, tf, 2)
  return candles[candles.length - 1] ?? null
}
