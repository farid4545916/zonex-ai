// Cloudflare Pages Function: /api/analyze
// Calls Gemini server-side so GEMINI_API_KEY never reaches the browser.
// POST /api/analyze  { prompt, symbol, candles: [[time,o,h,l,c], ...], lang }
// Returns the SMC plan JSON on success, or { error } with a status code.

const MODEL = 'gemini-3.5-flash-lite'
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent'

const SYSTEM_PROMPT_EN =
  'You are a disciplined Smart Money Concepts trading analyst. Reply ONLY with JSON: ' +
  '{"bias":"bullish|bearish","entry":number,"stopLoss":number,"takeProfit":number,' +
  '"zones":[{"kind":"demand|supply","low":number,"high":number,"note":string}],' +
  '"explanation":string}. Use the supplied candles actual price scale. ' +
  'Place stop-loss beyond the nearest invalidating swing and target at least 1:2 risk-reward.'

function respondIn(lang) {
  return lang === 'en' ? ' Respond exclusively in English.' : ' Réponds exclusivement en français.'
}

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export function onRequestOptions() {
  return new Response(null, { status: 204, headers: cors() })
}

export async function onRequestPost(context) {
  const apiKey = context.env.GEMINI_API_KEY
  if (!apiKey) {
    return json({ error: 'GEMINI_API_KEY not configured on the server' }, 503)
  }

  let body
  try {
    body = await context.request.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const { prompt, symbol, candles, lang } = body
  if (!Array.isArray(candles) || candles.length === 0) {
    return json({ error: 'Missing or empty "candles" array' }, 400)
  }

  const sample = candles.slice(-40)
  const userMsg =
    `${prompt || 'Analyze current market structure.'}\n\nSymbol: ${symbol || 'UNKNOWN'}\n` +
    `Latest OHLC samples (time,o,h,l,c):\n${JSON.stringify(sample)}`

  try {
    const url = ENDPOINT + '?key=' + encodeURIComponent(apiKey)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT_EN + respondIn(lang) }] },
        contents: [{ role: 'user', parts: [{ text: userMsg }] }],
        generationConfig: { temperature: 0.3, responseMimeType: 'application/json' },
      }),
    })

    if (!res.ok) {
      let detail = ''
      try {
        const errBody = await res.json()
        detail = errBody?.error?.message || JSON.stringify(errBody)
      } catch {
        detail = await res.text().catch(() => '')
      }
      return json({ error: `HTTP ${res.status} ${res.statusText}${detail ? ' - ' + detail : ''}` }, res.status)
    }

    const data = await res.json()
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) return json({ error: 'Empty Gemini response (no candidates)' }, 502)

    const plan = extractJson(text)
    return json({ source: 'gemini', plan })
  } catch (err) {
    return json({ error: err.message || 'Gemini request failed' }, 502)
  }
}

// Strip optional markdown ```json fences and isolate the first {...} block.
function extractJson(raw) {
  let s = String(raw || '').trim()
  const fence = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fence) s = fence[1].trim()
  if (!s.startsWith('{')) {
    const open = s.indexOf('{')
    const close = s.lastIndexOf('}')
    if (open !== -1 && close > open) s = s.slice(open, close + 1)
  }
  return JSON.parse(s)
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors() },
  })
}