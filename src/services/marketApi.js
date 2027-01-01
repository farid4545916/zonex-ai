// Market data engine.
// All provider calls go through the Cloudflare Pages Function at /api/market,
// so Twelve Data and Binance credentials live server-side only.
// The synthetic generator remains as a last-resort fallback when the proxy is
// unreachable (offline dev, upstream outage) — flagged as 'demo' for the UI badge.

export const PAIRS = {
  XAUUSD: { base: 3575.0, vol: 0.0012, tick: 0.01, decimals: 2, label: 'Gold / USD', tdSymbol: 'XAU/USD' },
  EURUSD: { base: 1.0845, vol: 0.0006, tick: 0.00001, decimals: 5, label: 'Euro / USD', tdSymbol: 'EUR/USD' },
  BTCUSDT: { base: 97250, vol: 0.0035, tick: 0.5, decimals: 1, label: 'Bitcoin / USDT' },
}

export const TIMEFRAMES = {
  '5m': 5 * 60,
  '15m': 15 * 60,
  '1h': 60 * 60,
  '4h': 4 * 60 * 60,
}

const MARKET_ENDPOINT = '/api/market'

/**
 * Which provider served the last successful response for this symbol.
 * Updated by fetchCandles/fetchLastPrice; defaults to 'proxy' until proven demo.
 */
const sourceCache = {}

export function dataSourceFor(symbol) {
  return sourceCache[symbol] || 'proxy'
}

function rememberSource(symbol, src) {
  sourceCache[symbol] = src
}

// ── Synthetic fallback ───────────────────────────────────────────────────────

function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFor(symbol, tf) {
  const s = `${symbol}:${tf}`
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Generate `count` synthetic candles ending at "now" (used only in demo mode). */
export function generateCandles(symbol = 'XAUUSD', tf = '15m', count = 300) {
  const meta = PAIRS[symbol] ?? PAIRS.XAUUSD
  const stepSec = TIMEFRAMES[tf] ?? TIMEFRAMES['15m']
  const rand = mulberry32(seedFor(symbol, tf))

  const now = Math.floor(Date.now() / 1000)
  const start = now - (now % stepSec) - count * stepSec

  const gauss = () => (rand() + rand() + rand() + rand() - 2) / 2

  const candles = []
  let price = meta.base * (0.985 + rand() * 0.03)
  let trend = (rand() - 0.5) * meta.vol * 0.4

  for (let i = 0; i < count; i++) {
    if (i % 40 === 0) trend = (rand() - 0.5) * meta.vol * 0.6

    const open = price
    const shock = gauss() * meta.vol * price
    const drift = trend * price
    const close = Math.max(meta.tick, open + drift + shock)

    const body = Math.abs(close - open)
    const wick = (body * (0.3 + rand() * 1.4)) + meta.tick * rand() * 2
    const high = Math.max(open, close) + wick * rand()
    const low = Math.min(open, close) - wick * rand()

    const moveRatio = body / (meta.vol * price || 1)
    const volume = Math.round((0.6 + rand() * 0.8 + moveRatio * 0.9) * 1000)

    candles.push({
      time: start + i * stepSec,
      open: round(open, meta.decimals),
      high: round(high, meta.decimals),
      low: round(low, meta.decimals),
      close: round(close, meta.decimals),
      volume,
    })
    price = close
  }

  const last = candles[candles.length - 1]
  const adj = meta.base - last.close
  if (Math.abs(adj) > meta.tick) {
    const shift = adj * 0.35
    for (let k = Math.max(0, candles.length - 25); k < candles.length; k++) {
      const w = (k - (candles.length - 25)) / 25
      const d = round(shift * w, meta.decimals)
      candles[k].open += d
      candles[k].high += d
      candles[k].low += d
      candles[k].close += d
    }
  }
  return candles
}

function round(v, decimals) {
  const f = 10 ** decimals
  return Math.round(v * f) / f
}

export function formatPrice(symbol, value) {
  const meta = PAIRS[symbol] ?? PAIRS.XAUUSD
  return Number(value).toFixed(meta.decimals)
}

// ── Proxy-backed live providers ──────────────────────────────────────────────

async function requestMarket(params) {
  const qs = new URLSearchParams(params).toString()
  const res = await fetch(`${MARKET_ENDPOINT}?${qs}`)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.error) {
    throw new Error(json.error || `API HTTP ${res.status}`)
  }
  return json
}

/**
 * Fetch candles from the /api/market proxy, else fall back to the synthetic
 * generator. Never throws — the chart always gets usable data.
 * Resolves to `{ candles, source }`.
 */
export async function fetchCandles(symbol = 'XAUUSD', tf = '15m', count = 300) {
  try {
    const json = await requestMarket({ symbol, interval: tf, outputsize: String(count), type: 'candles' })
    const src = json.source === 'binance' ? 'binance' : 'twelvedata'
    rememberSource(symbol, src)
    return { candles: json.candles, source: src }
  } catch (err) {
    console.warn('[marketApi] proxy fetch failed, using synthetic data:', err.message)
    rememberSource(symbol, 'demo')
    return { candles: generateCandles(symbol, tf, count), source: 'demo' }
  }
}

/** Latest traded price — used by the 5s poller. */
export async function fetchLastPrice(symbol = 'BTCUSDT') {
  const decimals = PAIRS[symbol]?.decimals ?? 2
  try {
    const json = await requestMarket({ symbol, type: 'price' })
    rememberSource(symbol, json.source === 'binance' ? 'binance' : 'twelvedata')
    return round(json.price, decimals)
  } catch (err) {
    console.warn('[marketApi] price poll failed:', err.message)
  }
  return null
}

/** Re-fetch just the most recent candle so the forming bar tracks live price. */
export async function refreshLatestCandle(symbol, tf) {
  const { candles } = await fetchCandles(symbol, tf, 2)
  return candles[candles.length - 1] ?? null
}