// Market data engine.
// - BTCUSDT   -> Binance public REST (no key required), polled live every 5s.
// - XAUUSD / EURUSD -> Twelve Data REST using VITE_TWELVEDATA_API_KEY.
//   When that key is missing we fall back to the synthetic generator and flag
//   the feed as "demo" so the UI can show a Demo Data badge.

export const PAIRS = {
  XAUUSD: { base: 3575.0, vol: 0.0012, tick: 0.01, decimals: 2, label: 'Gold / USD', provider: 'twelvedata', tdSymbol: 'XAU/USD' },
  EURUSD: { base: 1.0845, vol: 0.0006, tick: 0.00001, decimals: 5, label: 'Euro / USD', provider: 'twelvedata', tdSymbol: 'EUR/USD' },
  BTCUSDT: { base: 97250, vol: 0.0035, tick: 0.5, decimals: 1, label: 'Bitcoin / USDT', provider: 'binance' },
}

export const TIMEFRAMES = {
  '5m': 5 * 60,
  '15m': 15 * 60,
  '1h': 60 * 60,
  '4h': 4 * 60 * 60,
}

const BINANCE_BASE_URL = 'https://api.binance.com'
const TWELVE_DATA_BASE_URL = 'https://api.twelvedata.com'

function twelveDataKey() {
  return import.meta.env.VITE_TWELVEDATA_API_KEY || ''
}

/**
 * Which provider is actually serving this symbol right now.
 * Returns 'binance' | 'twelvedata' | 'demo'.
 */
export function dataSourceFor(symbol) {
  const meta = PAIRS[symbol] ?? PAIRS.XAUUSD
  if (meta.provider === 'binance') return 'binance'
  return twelveDataKey() ? 'twelvedata' : 'demo'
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

// ── Live providers ───────────────────────────────────────────────────────────

async function fetchBinance(symbol, tf, count) {
  const url = `${BINANCE_BASE_URL}/api/v3/klines?symbol=${symbol}&interval=${tf}&limit=${count}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Binance HTTP ${res.status}`)
  const raw = await res.json()
  const decimals = PAIRS[symbol]?.decimals ?? 2
  return raw.map((k) => ({
    time: Math.floor(k[0] / 1000),
    open: round(+k[1], decimals),
    high: round(+k[2], decimals),
    low: round(+k[3], decimals),
    close: round(+k[4], decimals),
    volume: +k[5],
  }))
}

async function fetchTwelveData(symbol, tf, count) {
  const key = twelveDataKey()
  if (!key) throw new Error('No Twelve Data API key configured')
  const tdSymbol = PAIRS[symbol]?.tdSymbol ?? symbol
  const url =
    `${TWELVE_DATA_BASE_URL}/time_series?symbol=${encodeURIComponent(tdSymbol)}&interval=${tf}` +
    `&outputsize=${count}&apikey=${encodeURIComponent(key)}`
  const res = await fetch(url)
  const json = await res.json()
  if (json.status === 'error') throw new Error(json.message || 'Twelve Data error')
  const decimals = PAIRS[symbol]?.decimals ?? 2
  return (json.values || [])
    .map((v) => ({
      time: Math.floor(new Date(v.datetime).getTime() / 1000),
      open: round(+v.open, decimals),
      high: round(+v.high, decimals),
      low: round(+v.low, decimals),
      close: round(+v.close, decimals),
      volume: +v.volume || 0,
    }))
    .sort((a, b) => a.time - b.time)
}

/**
 * Fetch candles from the correct live provider for the symbol, else fall back
 * to the synthetic generator. Never throws — the chart always gets usable data.
 * Resolves to `{ candles, source }`.
 */
export async function fetchCandles(symbol = 'XAUUSD', tf = '15m', count = 300) {
  const source = dataSourceFor(symbol)
  try {
    if (source === 'binance') return { candles: await fetchBinance(symbol, tf, count), source }
    if (source === 'twelvedata') return { candles: await fetchTwelveData(symbol, tf, count), source }
    return { candles: generateCandles(symbol, tf, count), source: 'demo' }
  } catch (err) {
    console.warn('[marketApi] live fetch failed, using synthetic data:', err.message)
    return { candles: generateCandles(symbol, tf, count), source: 'demo' }
  }
}

/** Latest traded price — cheap ticker call used by the 5s poller. */
export async function fetchLastPrice(symbol = 'BTCUSDT') {
  const source = dataSourceFor(symbol)
  const decimals = PAIRS[symbol]?.decimals ?? 2
  try {
    if (source === 'binance') {
      const res = await fetch(`${BINANCE_BASE_URL}/api/v3/ticker/price?symbol=${symbol}`)
      if (!res.ok) throw new Error(`Binance HTTP ${res.status}`)
      const json = await res.json()
      return round(+json.price, decimals)
    }
    if (source === 'twelvedata') {
      const key = twelveDataKey()
      const tdSymbol = PAIRS[symbol]?.tdSymbol ?? symbol
      const res = await fetch(
        `${TWELVE_DATA_BASE_URL}/quote?symbol=${encodeURIComponent(tdSymbol)}&apikey=${encodeURIComponent(key)}`,
      )
      const json = await res.json()
      if (json.status === 'error') throw new Error(json.message || 'Twelve Data error')
      return round(+json.close, decimals)
    }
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