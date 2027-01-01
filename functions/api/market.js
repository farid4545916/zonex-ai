// Cloudflare Pages Function: /api/market
// BTC, or (PAXG) et EUR/USD : Kraken Public API (sans clé)
// Twelve Data : inutilisé dans cette version

const KRAKEN_BASE = 'https://api.kraken.com/0/public'
const TD_BASE = 'https://api.twelvedata.com'

const KRAKEN_PAIRS = { BTCUSDT: 'XBTUSDT', XAUUSD: 'PAXGUSD', EURUSD: 'EURUSD' } // or = jeton PAXG
const SYMBOLS = new Set(['BTCUSDT', 'XAUUSD', 'EURUSD'])
const KRAKEN_INTERVAL = { '5m': 5, '15m': 15, '1h': 60, '4h': 240 }
const TD_INTERVAL = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h' }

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
  const requested = Math.floor(Number(url.searchParams.get('outputsize'))) || 300
  const outputsize = Math.max(1, Math.min(requested, 1000))
  const type = url.searchParams.get('type') || 'candles'

  if (!SYMBOLS.has(symbol)) return json({ error: `Unsupported symbol: ${symbol}` }, 400)
  if (!Object.hasOwn(TD_INTERVAL, interval)) return json({ error: `Unsupported interval: ${interval}` }, 400)

  try {
    if (Object.hasOwn(KRAKEN_PAIRS, symbol)) {
      return await krakenResponse(symbol, interval, outputsize, type)
    }
    return await twelveDataResponse(context, symbol, interval, outputsize, type)
  } catch (err) {
    return json({ error: err.message || 'Upstream request failed' }, 500)
  }
}

async function krakenResponse(symbol, interval, outputsize, type) {
  const pair = KRAKEN_PAIRS[symbol]
  const headers = { 'User-Agent': 'ZonexAI/1.0' }

  if (type === 'price') {
    const res = await fetch(`${KRAKEN_BASE}/Ticker?pair=${pair}`, { headers })
    if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`)
    const data = await res.json()
    if (data.error?.length) throw new Error(data.error.join(', '))
    const firstKey = Object.keys(data.result || {})[0]
    const price = Number(data.result?.[firstKey]?.c?.[0])
    if (!price) throw new Error('Kraken price missing')
    return json({ source: 'kraken', price })
  }

  const res = await fetch(`${KRAKEN_BASE}/OHLC?pair=${pair}&interval=${KRAKEN_INTERVAL[interval]}`, { headers })
  if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`)
  const data = await res.json()
  if (data.error?.length) throw new Error(data.error.join(', '))
  const firstKey = Object.keys(data.result || {}).find((k) => k !== 'last')
  const raw = (data.result?.[firstKey] || []).slice(-outputsize)
  if (!raw.length) throw new Error('Kraken candles missing')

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
    return json({ error: 'TWELVEDATA_API_KEY not configured on the server', source: 'demo' }, 503)
  }
  const tdSymbol = symbol.replace(/([A-Z]{3})([A-Z]{3})$/, '$1/$2')
  const tdInterval = TD_INTERVAL[interval]

  const cacheKey = `td:${type}:${tdSymbol}:${tdInterval}:${outputsize}`
  const TTL_SECONDS = 600 // 10 min : economise le quota Twelve Data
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
    const price = Number(data.close)
    if (!price) throw new Error('Twelve Data price missing')
    const payload = { source: 'twelvedata', price }
    await writeCache(payload)
    return json(payload)
  }

  const res = await fetch(
    `${TD_BASE}/time_series?symbol=${encodeURIComponent(tdSymbol)}&interval=${tdInterval}` +
      `&outputsize=${outputsize}&timezone=UTC&apikey=${encodeURIComponent(apiKey)}`,
  )
  const data = await res.json()
  if (data.status === 'error') throw new Error(data.message || 'Twelve Data error')
  const candles = (data.values || [])
    .map((v) => ({
      time: Math.floor(Date.parse(`${v.datetime.replace(' ', 'T')}Z`) / 1000),
      open: Number(v.open),
      high: Number(v.high),
      low: Number(v.low),
      close: Number(v.close),
      volume: Number(v.volume) || 0,
    }))
    .sort((a, b) => a.time - b.time)
  if (!candles.length) throw new Error('Twelve Data candles missing')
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
