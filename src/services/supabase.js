// Connexion par e-mail et crédits (la clé publishable est publique).
const URL_BASE = 'https://xdohyikscwxhnhcqhayn.supabase.co'
const KEY = 'sb_publishable_L0pk1SRTOejPRIfXdGufFA_VezJ1IzU'
const STORE = 'zonex_session'

async function call(path, body, token) {
  const res = await fetch(URL_BASE + path, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw Object.assign(new Error(data?.message || data?.msg || `HTTP ${res.status}`), { status: res.status })
  return data
}

function save(s) {
  localStorage.setItem(STORE, JSON.stringify(s))
  return s
}

export function signOut() {
  localStorage.removeItem(STORE)
}

export function sendLink(email) {
  return call(`/auth/v1/otp?redirect_to=${encodeURIComponent(window.location.origin + '/')}`, { email, create_user: true })
}

export async function getToken() {
  // Retour du lien reçu par e-mail : les jetons sont dans l'adresse.
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.get('access_token')) {
    save({ access: hash.get('access_token'), refresh: hash.get('refresh_token'), exp: Date.now() + Number(hash.get('expires_in')) * 1000 })
    window.history.replaceState(null, '', window.location.pathname)
  }
  let s = JSON.parse(localStorage.getItem(STORE) || 'null')
  if (!s) return null
  if (Date.now() > s.exp - 60000) {
    try {
      const r = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh })
      s = save({ access: r.access_token, refresh: r.refresh_token, exp: Date.now() + r.expires_in * 1000 })
    } catch (err) {
      if (err.status === 400 || err.status === 401) signOut()
      return null
    }
  }
  return s.access
}

export async function readCredits(token) {
  const rows = await call('/rest/v1/profiles?select=credits', null, token)
  return Number(rows[0]?.credits ?? 0)
}

export async function useCredit() {
  const token = await getToken()
  if (!token) throw new Error('NO_SESSION')
  return Number(await call('/rest/v1/rpc/use_credit', {}, token))
}
