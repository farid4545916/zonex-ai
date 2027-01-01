import React, { useState, useEffect } from "react";
import { AlertTriangle, ShieldAlert, CheckSquare, Square } from "lucide-react";

const DISCLAIMER_KEY = "zonex_risk_accepted_v1";

export default function RiskDisclaimerModal({ lang = "fr" }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    try {
      const accepted = localStorage.getItem(DISCLAIMER_KEY);
      if (!accepted) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  const isFr = lang === "fr";

  const handleAccept = () => {
    if (!checked) return;
    try {
      localStorage.setItem(DISCLAIMER_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-[#16181f] p-6 text-gray-100 shadow-2xl">
        {/* En-tête */}
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">
              {isFr
                ? "Mise en garde : Risques financiers & Jeux d'argent"
                : "Warning: Financial Risks & Gambling"}
            </h2>
            <p className="text-xs text-amber-400">
              {isFr
                ? "Accès réservé aux personnes majeures (18+)"
                : "Access restricted to adults (18+)"}
            </p>
          </div>
        </div>

        {/* Contenu de la mise en garde */}
        <div className="max-h-60 overflow-y-auto space-y-3 rounded-xl border border-white/10 bg-[#0d0e12] p-4 text-xs leading-relaxed text-gray-300">
          {isFr ? (
            <>
              <p>
                <strong className="text-white">1. Risque de perte totale et d'addiction :</strong>{" "}
                Le trading sur les marchés financiers (Or, Forex, Cryptomonnaies, CFD) comporte un
                risque élevé de perte rapide en capital et peut entraîner une dépendance financière
                et psychologique comparable aux jeux d'argent et de hasard.
              </p>
              <p>
                <strong className="text-white">2. Aucun conseil en investissement :</strong>{" "}
                Zonex AI est un logiciel d'analyse technique assisté par intelligence artificielle à
                but strictement éducatif et informatif. Les scénarios affichés ne garantissent aucun
                gain futur.
              </p>
              <p>
                <strong className="text-white">3. Jeu responsable :</strong>{" "}
                N'investissez jamais d'argent dont vous avez besoin pour vivre (loyer, santé,
                famille). Vous demeurez l'unique responsable de vos décisions et de vos pertes.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong className="text-white">1. High Risk of Total Loss & Addiction:</strong>{" "}
                Trading financial markets (Gold, Forex, Cryptocurrencies, CFDs) carries a high level
                of risk, may result in the rapid loss of your entire capital, and can lead to
                addiction similar to gambling.
              </p>
              <p>
                <strong className="text-white">2. Not Financial Advice:</strong>{" "}
                Zonex AI is an AI-powered technical analysis tool provided strictly for educational
                and informational purposes. Past or simulated setups do not guarantee future results.
              </p>
              <p>
                <strong className="text-white">3. Responsible Trading:</strong>{" "}
                Never risk money you cannot afford to lose. You are solely responsible for your own
                financial decisions.
              </p>
            </>
          )}
        </div>

        {/* Case à cocher obligatoire */}
        <button
          type="button"
          onClick={() => setChecked(!checked)}
          className="mt-4 flex w-full items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3 text-left text-xs text-gray-200 transition hover:border-amber-500/40"
        >
          {checked ? (
            <CheckSquare className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
          ) : (
            <Square className="h-4 w-4 shrink-0 text-gray-400 mt-0.5" />
          )}
          <span>
            {isFr
              ? "Je certifie avoir au moins 18 ans, j'ai pris connaissance des risques de perte en capital et d'addiction liés au trading et aux jeux d'argent."
              : "I certify that I am at least 18 years old and I understand the risks of capital loss and addiction associated with trading and gambling."}
          </span>
        </button>

        {/* Bouton de validation */}
        <button
          type="button"
          onClick={handleAccept}
          disabled={!checked}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ShieldAlert className="h-4 w-4" />
          {isFr ? "Accepter et accéder à Zonex AI" : "Accept & Enter Zonex AI"}
        </button>
      </div>
    </div>
  );
}
