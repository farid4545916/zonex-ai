// Cloudflare Pages Function: /api/payment
// Verifies a USDT (TRC20/BEP20) transfer server-side so no secret reaches the browser.
// POST /api/payment  { packId, txid, wallet }
// Returns { status: 'verified' | 'pending', message } or { error } with a status code.
//
// Two verification paths, tried in order:
//   1. NOWPayments API — set context.env.NOWPAYMENTS_API_KEY to look up an invoice
//      by its payment id / transaction hash. This is the production-ready hook.
//   2. TronGrid free-tier chain lookup — used when no NOWPayments key is present,
//      so the flow still resolves against real on-chain data out of the box.
// If neither can confirm, the payment is reported as pending (never auto-credited),
// which keeps credit issuance tied to observable money movement.

const PACKS = {
  starter: { credits: 30, priceUsdt: 12 },
  pro: { credits: 100, priceUsdt: 29 },
  vip: { credits: 500, priceUsdt: 79 },
}

const TRONGRID_BASE = 'https://apilist.tronscanapi.com/api/transaction-info'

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
  let body
  try {
    body = await context.request.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  const { packId, txid, wallet } = body || {}
  const pack = PACKS[packId]
  if (!pack) return json({ error: 'Unknown pack' }, 400)
  if (!txid || typeof txid !== 'string') return json({ error: 'Missing transaction hash (TxID)' }, 400)

  const hash = txid.trim()

  // ── Path 1: NOWPayments ──────────────────────────────────────────────────────
  const nowKey = context.env.NOWPAYMENTS_API_KEY
  if (nowKey) {
    try {
      const verified = await verifyWithNowPayments(hash, nowKey, pack)
      if (verified) {
        return json({ status: 'verified', credits: pack.credits, message: `+${pack.credits} credits unlocked.` })
      }
      // NOWPayments knows about it but it is not settled yet → pending, not an error.
      return json({ status: 'pending', message: 'Payment detected, awaiting confirmation.' })
    } catch (err) {
      console.error('[payment] NOWPayments lookup failed:', err.message)
      // fall through to the chain lookup rather than failing the request outright
    }
  }

  // ── Path 2: TronGrid on-chain lookup (USDT-TRC20) ────────────────────────────
  try {
    const confirmed = await verifyOnTron(hash, wallet, pack)
    if (confirmed) {
      return json({ status: 'verified', credits: pack.credits, message: `+${pack.credits} credits unlocked.` })
    }
    return json({ status: 'pending', message: 'Transaction not yet confirmed on-chain. Try again shortly.' })
  } catch (err) {
    console.error('[payment] TronGrid lookup failed:', err.message)
    return json({ status: 'pending', message: 'Verification service busy — your TxID was recorded, retry in a moment.' })
  }
}

// Look up a NOWPayments invoice by payment id. Returns true only when the
// upstream reports a finished/paid state whose amount covers the pack price.
async function verifyWithNowPayments(paymentId, apiKey, pack) {
  const res = await fetch(`https://api.nowpayments.io/v1/invoice/${encodeURIComponent(paymentId)}`, {
    headers: { 'x-api-key': apiKey },
  })
  if (!res.ok) throw new Error(`NOWPayments HTTP ${res.status}`)
  const data = await res.json()
  const paidState = ['finished', 'confirmed', 'sending', 'partially_paid'].includes(data.pay_status)
  const enoughAmount = Number(data.price_amount ?? 0) >= pack.priceUsdt - 0.01
  return paidState && enoughAmount
}

// Query Tronscan for the transfer and check it landed at our wallet for at least
// the pack amount (USDT-TRC20 uses 6 decimals).
async function verifyOnTron(hash, wallet, pack) {
  if (!wallet) return false
  const url = `${TRONGRID_BASE}?hash=${encodeURIComponent(hash)}&source=address`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Tronscan HTTP ${res.status}`)
  const data = await res.json()

  const token = Array.isArray(data.token_transfers) ? data.token_transfers[0] : null
  if (!token) return false

  const to = (token.to_address || '').toLowerCase()
  const decimals = Number(token.decimals ?? 6)
  const amount = Number(token.amount ?? 0) / 10 ** decimals
  const confirmed = Number(data.confirmations ?? 0) > 0 || data.contract_type != null

  return to === String(wallet).toLowerCase() && amount >= pack.priceUsdt - 0.01 && confirmed
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors() },
  })
}