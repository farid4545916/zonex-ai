import { useState } from 'react'
import { sendLink } from '../services/supabase'

// mode : 'login' (pas connecté) ou 'locked' (essai terminé)
export default function AccessGate({ mode, lang, onLogout }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('')
  const fr = lang === 'fr'
  if (!mode) return null

  async function submit(e) {
    e.preventDefault()
    setStatus(fr ? 'Envoi…' : 'Sending…')
    try {
      await sendLink(email.trim())
      setStatus(fr ? 'Lien envoyé. Ouvrez votre e-mail (et les spams).' : 'Link sent. Check your inbox and spam folder.')
    } catch (err) {
      setStatus((fr ? 'Envoi impossible : ' : 'Could not send: ') + err.message)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/90 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/30 bg-[#101827] p-6 text-center">
        {mode === 'login' ? (
          <form onSubmit={submit} className="space-y-3">
            <h2 className="text-lg font-semibold text-white">{fr ? '3 crédits offerts' : '3 free credits'}</h2>
            <p className="text-sm text-slate-300">{fr ? 'Connectez-vous par e-mail pour essayer Zonex AI.' : 'Sign in by email to try Zonex AI.'}</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-mail" className="w-full rounded-lg border border-white/10 bg-[#080f1b] px-3 py-2 text-sm text-white" />
            <button type="submit" className="w-full rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-[#101827]">{fr ? 'Recevoir le lien' : 'Send me a link'}</button>
            <p className="text-xs text-amber-300">{status}</p>
          </form>
        ) : (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">{fr ? 'Essai terminé' : 'Trial ended'}</h2>
            <p className="text-sm text-slate-300">{fr ? 'Vos crédits sont épuisés. L’offre payante arrive bientôt. N’envoyez pas d’argent pour le moment.' : 'You have used all your credits. Paid plans are coming soon. Please do not send money yet.'}</p>
            <button onClick={onLogout} className="text-sm text-amber-300 underline">{fr ? 'Se déconnecter' : 'Sign out'}</button>
          </div>
        )}
      </div>
    </div>
  )
}
