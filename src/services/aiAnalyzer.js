// AI market-analysis engine (Smart Money Concepts flavour).
// Real analysis is proxied through the /api/analyze Cloudflare Pages Function,
// so the Gemini key lives server-side only. When that proxy reports "not
// configured" (HTTP 503) or is unreachable, the local technical engine takes
// over so the app still works offline. Both engines emit their narrative in the
// active UI language (fr/en).

import { PAIRS } from './marketApi'
import { t } from '../i18n/translations'

export const ANALYZE_ENDPOINT = '/api/analyze'

export const CREDIT_COST = 0.5

// ── Local technical engine (fallback) ────────────────────────────────────────

function findSwings(candles, lookback = 3) {
  const highs = []
  const lows = []
  for (let i = lookback; i < candles.length - lookback; i++) {
    const c = candles[i]
    let isHigh = true
    let isLow = true
    for (let j = 1; j <= lookback; j++) {
      if (candles[i - j].high >= c.high || candles[i + j].high >= c.high) isHigh = false
      if (candles[i - j].low <= c.low || candles[i + j].low <= c.low) isLow = false
    }
    if (isHigh) highs.push({ index: i, time: c.time, price: c.high })
    if (isLow) lows.push({ index: i, time: c.time, price: c.low })
  }
  return { highs, lows }
}

// Break-of-structure: last confirmed swing whose level was taken out by a close.
function detectBOS(candles, swings) {
  const last = candles[candles.length - 1]
  const recentLows = swings.lows.slice(-4)
  const recentHighs = swings.highs.slice(-4)

  const bullLow = recentLows.find((l) => last.close > l.price)
  const bearHigh = recentHighs.find((h) => last.close < h.price)

  if (bullLow && (!bearHigh || bullLow.index >= bearHigh.index)) {
    return { type: 'bullish', label: 'BOS', time: last.time, price: bullLow.price, refIndex: bullLow.index }
  }
  if (bearHigh) {
    return { type: 'bearish', label: 'CH', time: last.time, price: bearHigh.price, refIndex: bearHigh.index }
  }
  return null
}

function atr(candles, period = 14) {
  const slice = candles.slice(-period - 1)
  let sum = 0
  for (let i = 1; i < slice.length; i++) {
    const prev = slice[i - 1].close
    sum += Math.max(
      slice[i].high - slice[i].low,
      Math.abs(slice[i].high - prev),
      Math.abs(slice[i].low - prev),
    )
  }
  return sum / Math.max(1, slice.length - 1)
}

function round(v, d) {
  const f = 10 ** d
  return Math.round(v * f) / f
}

// Bilingual phrasing for the deterministic engine's narrative + zone notes.
const LOCAL_COPY = {
  fr: {
    firstLine: (sym, structWord, near, anchor) => `${sym} a affiché une ${structWord} ${near} ${anchor}. `,
    bosBull: 'cassure de structure haussière',
    bosBear: 'changement de caractère baissier',
    rangeBound: 'réaction en range',
    near: 'près de',
    posIn: (pct) => `Le prix se situe à ${pct}% du range local,`,
    biasLine: (bias) =>
      bias === 'bullish'
        ? ` le scénario haussier favorise un repli vers la zone de demande discount avant continuation.`
        : ` le scénario baissier favorise un rebond vers la zone d'offre premium avant continuation.`,
    invalidation: (swing, rr) =>
      `L'invalidation se place au-delà du ${swing} ; viser un ratio fixe 1:${rr} garde le risque symétrique.`,
    swingLow: 'point bas',
    swingHigh: 'point haut',
    demandZone: 'Zone de demande discount (local)',
    supplyOverhead: 'Offre premium au-dessus',
    supplyZone: "Zone d'offre premium (local)",
    demandBelow: 'Demande discount en dessous',
  },
  en: {
    firstLine: (sym, structWord, near, anchor) => `${sym} printed a ${structWord} ${near} ${anchor}. `,
    bosBull: 'bullish break of structure',
    bosBear: 'bearish change of character',
    rangeBound: 'range-bound reaction',
    near: 'near',
    posIn: (pct) => `Price sits at ${pct}% of the local dealing range,`,
    biasLine: (bias) =>
      bias === 'bullish'
        ? ' the bullish scenario favours a retracement into the discount demand zone before continuation.'
        : " the bearish scenario favours a pullback into the premium supply zone before continuation.",
    invalidation: (swing, rr) =>
      `Invalidation rests beyond the ${swing}; targeting a fixed 1:${rr} reward keeps risk symmetric.`,
    swingLow: 'swing low',
    swingHigh: 'swing high',
    demandZone: 'Discount demand zone (local)',
    supplyOverhead: 'Premium supply overhead',
    supplyZone: 'Premium supply zone (local)',
    demandBelow: 'Discount demand below',
  },
}

/** Deterministic SMC-style analysis from raw candles. */
export function analyzeLocally(candles, symbol, lang = 'fr') {
  const meta = PAIRS[symbol] ?? PAIRS.XAUUSD
  const d = meta.decimals
  const last = candles[candles.length - 1]
  const price = last.close
  const cp = LOCAL_COPY[lang] || LOCAL_COPY.fr

  const swings = findSwings(candles.slice(-120), 3)
  const bos = detectBOS(candles, swings)

  const recentHighs = swings.highs.slice(-3).map((s) => s.price)
  const recentLows = swings.lows.slice(-3).map((s) => s.price)
  const rangeHigh = Math.max(...recentHighs, price)
  const rangeLow = Math.min(...recentLows, price)
  const vol = atr(candles) || (price * meta.vol * 2)

  // Bias: BOS direction, weighted by where price sits in the local range.
  const posInRange = (price - rangeLow) / Math.max(rangeHigh - rangeLow, meta.tick)
  let bias = 'bullish'
  if (bos?.type === 'bearish') bias = 'bearish'
  else if (bos?.type === 'bullish') bias = 'bullish'
  else bias = posInRange >= 0.5 ? 'bullish' : 'bearish'

  const bullish = bias === 'bullish'
  const entryZone = bullish
    ? { low: round(Math.max(rangeLow, price - vol * 0.8), d), high: round(price - vol * 0.25, d) }
    : { low: round(price + vol * 0.25, d), high: round(Math.min(rangeHigh, price + vol * 0.8), d) }
  const entry = round((entryZone.low + entryZone.high) / 2, d)

  const stopBuffer = vol * 0.6
  const stopLoss = bullish
    ? round(Math.min(entryZone.low - stopBuffer, rangeLow - stopBuffer), d)
    : round(Math.max(entryZone.high + stopBuffer, rangeHigh + stopBuffer), d)

  const risk = Math.abs(entry - stopLoss)
  const takeProfit = bullish ? round(entry + risk * 2, d) : round(entry - risk * 2, d)

  const zones = bullish
    ? [
        { kind: 'demand', low: entryZone.low, high: entryZone.high, note: cp.demandZone },
        { kind: 'supply', low: round(rangeHigh - vol * 0.3, d), high: round(rangeHigh, d), note: cp.supplyOverhead },
      ]
    : [
        { kind: 'supply', low: entryZone.low, high: entryZone.high, note: cp.supplyZone },
        { kind: 'demand', low: round(rangeLow, d), high: round(rangeLow + vol * 0.3, d), note: cp.demandBelow },
      ]

  const rr = risk > 0 ? (Math.abs(takeProfit - entry) / risk).toFixed(1) : '2.0'
  const structWord = bos ? (bos.type === 'bullish' ? cp.bosBull : cp.bosBear) : cp.rangeBound
  const anchor = round(bos?.price ?? (bullish ? rangeLow : rangeHigh), d)
  const swingWord = bullish ? cp.swingLow : cp.swingHigh
  const explanation =
    cp.firstLine(symbol, structWord, cp.near, anchor) +
    cp.posIn((posInRange * 100).toFixed(0)) +
    cp.biasLine(bias) +
    cp.invalidation(swingWord, rr)

  return {
    bias,
    entry,
    stopLoss,
    takeProfit,
    riskReward: Number(rr),
    zones: zones.map((z) => ({ ...z, low: round(z.low, d), high: round(z.high, d) })),
    bos,
    markers: buildMarkers(swings, bos, last),
    explanation,
    source: 'local-engine',
  }
}

function buildMarkers(swings, bos, last) {
  const markers = []
  if (bos) {
    markers.push({
      time: last.time,
      position: bos.type === 'bullish' ? 'belowBar' : 'aboveBar',
      color: bos.type === 'bullish' ? '#10b981' : '#ef4444',
      shape: bos.type === 'bullish' ? 'arrowUp' : 'arrowDown',
      text: bos.label,
    })
  }
  const swing = [...swings.highs.slice(-2), ...swings.lows.slice(-2)].sort((a, b) => a.index - b.index)
  for (const s of swing) {
    const isHigh = swings.highs.some((h) => h.index === s.index)
    markers.push({
      time: s.time,
      position: isHigh ? 'aboveBar' : 'belowBar',
      color: '#f59e0b',
      shape: isHigh ? 'invertedCircle' : 'circle',
      text: isHigh ? 'SH' : 'SL',
    })
  }
  return markers.sort((a, b) => a.time - b.time)
}

// ── Gemini routing (real AI analysis) ────────────────────────────────────────

function systemPrompt(lang) {
  const tr = t(lang)
  return (
    'You are a disciplined Smart Money Concepts trading analyst. Reply ONLY with JSON: ' +
    '{"bias":"bullish|bearish","entry":number,"stopLoss":number,"takeProfit":number,' +
    '"zones":[{"kind":"demand|supply","low":number,"high":number,"note":string}],' +
    '"explanation":string}. Use the supplied candles\' actual price scale. ' +
    'Place stop-loss beyond the nearest invalidating swing and target at least 1:2 risk-reward. ' +
    tr.respondIn +
    ' The "note" and "explanation" fields must be written in that same language.'
  )
}

// Routes through the /api/analyze Cloudflare Function so GEMINI_API_KEY stays
// server-side. Returns the parsed plan on success, null when no proxy is
// reachable in a way that implies "not configured", or { __error: string }
// describing the exact upstream status/message so the UI can surface it verbatim.
async function callGemini(prompt, candles, symbol, lang) {
  const sample = candles.slice(-40).map((c) => [c.time, c.open, c.high, c.low, c.close])

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, symbol, candles: sample, lang }),
    })

    const payload = await res.json().catch(() => ({}))

    // Server signals "no key configured" → behave like the pre-proxy local path.
    if (res.status === 503) return null

    if (!res.ok) {
      throw new Error(payload.error || `HTTP ${res.status} ${res.statusText}`)
    }
    if (payload.error) throw new Error(payload.error)

    return payload.plan ?? payload
  } catch (err) {
    console.error(
      '[aiAnalyzer] /api/analyze call FAILED:',
      err.message,
      '- falling back to local technical engine.',
      err,
    )
    return { __error: err.message }
  }
}

/**
 * True when the server-side proxy reports Gemini configured. The key itself is
 * never visible to the browser, so this asks /api/analyze directly (a HEAD-less
 * probe with an empty body returns 503 "not configured" or 400 "missing input").
 */
export async function hasLiveAI() {
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    return res.status !== 503 && res.status !== 404
  } catch {
    return false
  }
}

/**
 * Main entry point used by the UI. Resolves to the structured analysis object;
 * always succeeds thanks to the local fallback. `lang` ('fr' | 'en') controls
 * the language of every generated string.
 */
export async function analyzeMarket(candles, symbol, prompt = 'Analyze current market structure.', lang = 'fr') {
  const local = analyzeLocally(candles, symbol, lang)
  const llm = await callGemini(prompt, candles, symbol, lang)

  // No key configured → pure local result.
  if (llm === null) return local

  // Key present but API returned an error → attach the message so UI shows it.
  if (llm.__error) {
    return { ...local, source: 'gemini-fallback', apiError: llm.__error }
  }

  const meta = PAIRS[symbol] ?? PAIRS.XAUUSD
  const d = meta.decimals
  return {
    ...local,
    bias: llm.bias === 'bearish' ? 'bearish' : 'bullish',
    entry: round(llm.entry, d),
    stopLoss: round(llm.stopLoss, d),
    takeProfit: round(llm.takeProfit, d),
    zones: Array.isArray(llm.zones) && llm.zones.length
      ? llm.zones.map((z) => ({ kind: z.kind === 'supply' ? 'supply' : 'demand', low: round(z.low, d), high: round(z.high, d), note: z.note || '' }))
      : local.zones,
    explanation: typeof llm.explanation === 'string' && llm.explanation.trim() ? llm.explanation : local.explanation,
    riskReward: Math.abs(local.entry - local.stopLoss) > 0
      ? Number((Math.abs(llm.takeProfit - llm.entry) / Math.abs(llm.entry - llm.stopLoss)).toFixed(1))
      : local.riskReward,
    source: 'gemini',
  }
}