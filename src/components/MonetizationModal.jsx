export default function MonetizationModal({ open, onClose, lang }) {
  if (!open) return null
  const fr = lang === 'fr'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/30 bg-[#101827] p-5 text-center">
        <h2 className="text-lg font-semibold text-white">{fr ? 'Recharge bientôt disponible' : 'Top-up coming soon'}</h2>
        <p className="mt-2 text-sm text-slate-300">
          {fr ? 'Les paiements sont momentanément désactivés. N’envoyez pas d’argent.' : 'Payments are temporarily disabled. Please do not send any money.'}
        </p>
        <button onClick={onClose} className="mt-4 w-full rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-[#101827]">
          {fr ? 'Fermer' : 'Close'}
        </button>
      </div>
    </div>
  )
}
