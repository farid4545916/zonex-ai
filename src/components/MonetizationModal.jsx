import React, { useState } from "react";
import { X, Wallet, Copy, Check, Sparkles, ShieldCheck, Loader2 } from "lucide-react";
import { USDT_WALLET_ADDRESS, CRYPTO_PACKS } from "../config/monetization";

export default function MonetizationModal({ open, isOpen, onClose, onAddCredits, lang = "fr" }) {
  const [selectedPack, setSelectedPack] = useState(CRYPTO_PACKS[1] || CRYPTO_PACKS[0]);
  const [copied, setCopied] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [successCredits, setSuccessCredits] = useState(null);

  const visible = Boolean(open ?? isOpen);
  if (!visible) return null;

  const isFr = lang === "fr";

  const handleCopy = () => {
    navigator.clipboard.writeText(USDT_WALLET_ADDRESS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    const cleanTx = txHash.trim();

    if (!cleanTx || cleanTx.length < 16) {
      setError(
        isFr
          ? "Veuillez entrer un hash de transaction (TxID) valide."
          : "Please enter a valid transaction hash (TxID)."
      );
      return;
    }

    setError("");
    setVerifying(true);

    try {
      const res = await fetch("/api/verify-usdt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txid: cleanTx }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(
          data.error ||
            (isFr
              ? "Transaction introuvable ou non confirmée sur le réseau TRC20."
              : "Transaction not found or unconfirmed on TRC20 network.")
        );
        setVerifying(false);
        return;
      }

      const unlocked = data.creditsAdded || selectedPack.credits;
      setSuccessCredits(unlocked);
      onAddCredits(unlocked);

      setTimeout(() => {
        setSuccessCredits(null);
        setTxHash("");
        setVerifying(false);
        onClose();
      }, 1800);
    } catch (err) {
      setError(
        isFr
          ? "Erreur réseau lors de la vérification blockchain."
          : "Network error while verifying transaction."
      );
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-lg rounded-2xl border border-amber-500/30 bg-[#16181f] p-6 text-white shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">
              {isFr ? "Recharger vos crédits Zonex AI" : "Top Up Zonex AI Credits"}
            </h2>
            <p className="text-xs text-gray-400">
              {isFr
                ? "Paiement instantané en crypto USDT (TRC20)"
                : "Instant payment via USDT (TRC20) crypto"}
            </p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2.5">
          {CRYPTO_PACKS.map((pack) => {
            const active = selectedPack.id === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPack(pack)}
                className={`relative rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-white/10 bg-[#0d0e12] hover:border-white/25"
                }`}
              >
                {pack.popular && (
                  <span className="absolute -top-2.5 right-2 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-black">
                    TOP
                  </span>
                )}
                <div className="text-xs capitalize text-gray-400">{pack.id}</div>
                <div className="mt-1 text-base font-bold text-white">
                  {pack.credits} <span className="text-xs font-normal text-amber-400">Cr</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-emerald-400">
                  ${pack.priceUsdt} USDT
                </div>
              </button>
            );
          })}
        </div>

        <div className="mb-4 rounded-xl border border-white/10 bg-[#0d0e12] p-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs text-gray-400">
            <span className="flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-amber-400" />
              {isFr ? "Envoyez exactement" : "Send exactly"}{" "}
              <strong className="text-white">${selectedPack.priceUsdt} USDT</strong>
            </span>
            <span className="rounded bg-white/5 px-2 py-0.5 text-[11px] text-amber-400">
              TRC20 (Tron)
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/40 px-3 py-2">
            <code className="truncate text-xs text-gray-200">{USDT_WALLET_ADDRESS}</code>
            <button
              type="button"
              onClick={handleCopy}
              className="flex shrink-0 items-center gap-1 rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/30"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? (isFr ? "Copié" : "Copied") : isFr ? "Copier" : "Copy"}
            </button>
          </div>
        </div>

        <form onSubmit={handleConfirmPayment} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-gray-400">
              {isFr
                ? "Hash de transaction (TxID) après envoi :"
                : "Transaction Hash (TxID) after transfer:"}
            </label>
            <input
              type="text"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder="TxID TRC20..."
              disabled={verifying}
              className="w-full rounded-xl border border-white/10 bg-[#0d0e12] px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:border-amber-500 focus:outline-none disabled:opacity-50"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={verifying || successCredits !== null}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-2.5 text-sm font-bold text-black transition hover:brightness-110 disabled:opacity-60"
          >
            {verifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isFr ? "Vérification sur la blockchain..." : "Verifying on blockchain..."}
              </>
            ) : successCredits !== null ? (
              <>
                <ShieldCheck className="h-4 w-4" />
                {isFr
                  ? `+${successCredits} crédits ajoutés !`
                  : `+${successCredits} credits added!`}
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                {isFr
                  ? `Valider et recevoir +${selectedPack.credits} crédits`
                  : `Confirm & unlock +${selectedPack.credits} credits`}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
