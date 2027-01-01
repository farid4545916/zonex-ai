// Cloudflare Pages Function: /api/market
// BTC, or (jeton PAXG) et EUR/USD : Kraken Public API, sans clé, avec cache partagé

const KRAKEN_BASE = 'https://api.kraken.com/0/public'
const PAIRS = { BTCUSDT: 'XBTUSDT', XAUUSD: 'PAXGUSD', EURUSD: 'EURUSD' }
const INTERVALS = { '5m': 5, '15m': 15, '1h': 60, '4h': 240 }
const TTL = { price: 5, candles: 15 } // secondes
const MAX_STALE = 60 // secondes : au-delà, une erreur vaut mieux qu'un vieux prix

const memo = new Map() // dernière réponse valide
const pending = new Map() // appels Kraken en cours

function headers(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extra,
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }),
  })
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: headers() })
}

async function load(context, url, ttl) {
  const edge = globalThis.caches?.default
  const hit = edge && (await edge.match(url))
  if (hit) return hit.json()

  const res = await fetch(url, {
    headers: { 'User-Agent': 'ZonexAI/1.0' },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Kraken HTTP ${res.status}`)
  const data = await res.json()
  if (data.error?.length) throw new Error(data.error.join(', '))

  const entry = { at: Date.now(), result: data.result }
  if (edge) {
    const copy = new Response(JSON.stringify(entry), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${ttl}` },
    })
    context.waitUntil(edge.put(url, copy))
  }
  return entry
}

async function cached(context, url, ttl) {
  const last = memo.get(url)
  if (last && Date.now() - last.at < ttl * 1000) return last

  if (!pending.has(url)) {
    pending.set(url, load(context, url, ttl).finally(() => pending.delete(url)))
  }
  try {
    const entry = await pending.get(url)
    memo.set(url, entry)
    return entry
  } catch (err) {
    if (last && Date.now() - last.at < MAX_STALE * 1000) return { ...last, stale: true }
    throw err
  }
}

export async function onRequestGet(context) {
  const params = new URL(context.request.url).searchParams
  const symbol = params.get('symbol') || 'XAUUSD'
  const interval = params.get('interval') || '15m'
  const type = params.get('type') === 'price' ? 'price' : 'candles'
  const requested = Math.floor(Number(params.get('outputsize'))) || 300
  const outputsize = Math.max(1, Math.min(requested, 720)) // Kraken : 720 bougies max

  if (!Object.hasOwn(PAIRS, symbol)) return json({ error: `Unsupported symbol: ${symbol}` }, 400)
  if (!Object.hasOwn(INTERVALS, interval)) return json({ error: `Unsupported interval: ${interval}` }, 400)

  const path = type === 'price' ? 'Ticker?' : `OHLC?interval=${INTERVALS[interval]}&`
  const url = `${KRAKEN_BASE}/${path}pair=${PAIRS[symbol]}`

  try {
    const { result, at, stale = false } = await cached(context, url, TTL[type])
    const key = Object.keys(result || {}).find((k) => k !== 'last')
    const meta = { source: 'kraken', fetchedAt: at, stale }

    if (type === 'price') {
      const price = Number(result?.[key]?.c?.[0])
      if (!price) throw new Error('Kraken price missing')
      return json({ ...meta, price })
    }

    const candles = (result?.[key] || []).slice(-outputsize).map((k) => ({
      time: Number(k[0]),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[6]) || 0,
    }))
    if (!candles.length) throw new Error('Kraken candles missing')
    return json({ ...meta, candles })
  } catch (err) {
    return json({ error: err.message || 'Upstream request failed' }, 500)
  }
}
