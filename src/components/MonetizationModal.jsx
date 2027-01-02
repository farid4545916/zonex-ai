import { useEffect, useState } from 'react'

const PACKS = [
  { id: '30', credits: 30, price: 15 },
  { id: '100', credits: 100, price: 45 },
  { id: '500', credits: 500, price: 199 },
]

export default function MonetizationModal({ open, onClose, lang = 'fr' }) {
  const fr = lang === 'fr'
  const [wallet, setWallet] = useState('')
  const [network, setNetwork] = useState('TRC-20')
  const [selectedPack, setSelectedPack] = useState(PACKS[0])
  const [txHash, setTxHash] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    let active = true
    setStatus('')
    fetch('/api/payment')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return
        if (data?.ok && data?.walletAddress) {
          setWallet(data.walletAddress)
          setNetwork(data.network || 'TRC-20')
        } else {
          setStatus(fr ? 'Adresse USDT indisponible.' : 'USDT address unavailable.')
        }
      })
      .catch(() => {
        if (active) setStatus(fr ? 'Erreur de chargement.' : 'Failed to load address.')
      })
    return () => {
      active = false
    }
  }, [open, fr])

  if (!open) return null

  async function copyAddress() {
    if (!wallet) return
    try {
      await navigator.clipboard.writeText(wallet)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  async function verifyPayment(e) {
    e.preventDefault()
    if (!txHash.trim()) return
    setLoading(true)
    setStatus(fr ? 'Vérification en cours…' : 'Verifying…')
    try {
      const res = await fetch('/api/verify-usdt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txHash: txHash.trim(),
          expectedAmount: selectedPack.price,
        }),
      })
      const data = await res.json()
      if (data?.ok) {
        setStatus(
          fr
            ? `Paiement confirmé (${data.receivedAmount ?? selectedPack.price} USDT).`
            : `Payment confirmed (${data.receivedAmount ?? selectedPack.price} USDT).`
        )
      } else {
        setStatus(data?.error || (fr ? 'Transaction introuvable.' : 'Transaction not found.'))
      }
    } catch {
      setStatus(fr ? 'Erreur réseau lors de la vérification.' : 'Network error during verification.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/30 bg-[#101827] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {fr ? 'Recharger en USDT' : 'Top up with USDT'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {PACKS.map((pack) => {
            const active = selectedPack.id === pack.id
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPack(pack)}
                className={`rounded-xl border p-2.5 text-center transition ${
                  active
                    ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                    : 'border-white/10 bg-[#080f1b] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-sm font-bold">{pack.credits}</div>
                <div className="text-[11px] opacity-80">{pack.price} USDT</div>
              </button>
            )
          })}
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#080f1b] p-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{fr ? `Réseau : ${network} uniquement` : `Network: ${network} only`}</span>
            <button
              type="button"
              onClick={copyAddress}
              className="text-amber-300 underline hover:text-amber-200"
            >
              {copied ? (fr ? 'Copié' : 'Copied') : fr ? 'Copier' : 'Copy'}
            </button>
          </div>
          <div className="mt-1.5 break-all font-mono text-xs text-emerald-300">
            {wallet || '…'}
          </div>
        </div>

        <form onSubmit={verifyPayment} className="mt-4 space-y-3">
          <input
            type="text"
            required
            value={txHash}
            onChange={(e) => setTxHash(e.target.value)}
            placeholder={fr ? 'Collez le TxID / Hash de transaction' : 'Paste transaction hash / TxID'}
            className="w-full rounded-lg border border-white/10 bg-[#080f1b] px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-[#101827] hover:bg-amber-300 disabled:opacity-60"
          >
            {loading
              ? fr ? 'Vérification…' : 'Verifying…'
              : fr ? 'Vérifier le paiement' : 'Verify payment'}
          </button>
        </form>

        {status && <p className="mt-3 text-center text-xs text-amber-300">{status}</p>}
      </div>
    </div>
  )
}
