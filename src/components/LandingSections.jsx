import React from "react";
import { Sparkles, TrendingUp, ShieldCheck, Zap, Layers, Coins, ArrowUp, AlertTriangle } from "lucide-react";
import { CRYPTO_PACKS } from "../config/monetization";
import { BRAND_NAME } from "../config/brand";

export default function LandingSections({ lang = "fr", onOpenRecharge, onOpenDisclaimer }) {
  const isFr = lang === "fr";
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <div className="border-t border-edge bg-ink text-gray-100">
      <section className="mx-auto max-w-6xl px-4 py-14 text-center">
        <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1 text-xs font-semibold text-gold">
          <Sparkles size={14} />
          {isFr ? "Co-Pilote d'Analyse Technique IA • Or, Forex & Crypto" : "AI Technical Analysis Co-Pilot • Gold, Forex & Crypto"}
        </div>

        <h1 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {isFr
            ? "Identifiez les zones institutionnelles et vos niveaux de trading en quelques secondes."
            : "Identify institutional zones and precise trade levels in seconds."}
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          {isFr
            ? "Zonex AI analyse la structure du marché en temps réel sur XAUUSD, EURUSD et BTCUSDT pour tracer automatiquement les zones d'offre et de demande, l'entrée, le Stop-Loss et le Take-Profit."
            : "Zonex AI analyzes real-time market structure on XAUUSD, EURUSD, and BTCUSDT to automatically plot supply & demand zones, entry, Stop-Loss, and Take-Profit levels."}
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={scrollToTop}
            className="flex items-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-bold text-ink transition hover:brightness-110"
          >
            <ArrowUp size={16} />
            {isFr ? "Utiliser le terminal en direct" : "Use Live Terminal"}
          </button>

          <button
            type="button"
            onClick={onOpenRecharge}
            className="flex items-center gap-2 rounded-xl border border-edge bg-panel px-5 py-3 text-sm font-semibold text-gray-200 transition hover:border-gold/50 hover:text-gold"
          >
            <Coins size={16} className="text-gold" />
            {isFr ? "Recharger des crédits (USDT)" : "Top Up Credits (USDT)"}
          </button>
        </div>
      </section>

      <section className="border-y border-edge bg-panel/60 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-8 text-center text-xl font-bold text-white sm:text-2xl">
            {isFr ? "Comment fonctionne Zonex AI ?" : "How Zonex AI Works"}
          </h2>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-edge bg-panel p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gold/10 text-gold">
                <Zap size={20} />
              </div>
              <h3 className="text-base font-bold text-white">
                {isFr ? "1. Flux de marché en direct" : "1. Real-Time Market Feed"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {isFr
                  ? "Suivez les cotations en temps réel sur l'Or (XAUUSD), l'Euro (EURUSD) et le Bitcoin (BTCUSDT) sur plusieurs unités de temps."
                  : "Track live quotes on Gold (XAUUSD), Euro (EURUSD), and Bitcoin (BTCUSDT) across multiple timeframes."}
              </p>
            </div>

            <div className="rounded-2xl border border-edge bg-panel p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-bull/10 text-bull">
                <Layers size={20} />
              </div>
              <h3 className="text-base font-bold text-white">
                {isFr ? "2. Détection SMC & Liquidité" : "2. SMC & Liquidity Detection"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {isFr
                  ? "L'IA repère les zones de demande/offre clés et trace directement les rectangles et niveaux sur votre graphique."
                  : "The AI spots key supply/demand zones and draws rectangles and price levels directly onto your chart."}
              </p>
            </div>

            <div className="rounded-2xl border border-edge bg-panel p-6">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400">
                <TrendingUp size={20} />
              </div>
              <h3 className="text-base font-bold text-white">
                {isFr ? "3. Plan de trade structuré" : "3. Structured Trade Plan"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {isFr
                  ? "Obtenez un biais clair, un point d'entrée, un Stop-Loss, un Take-Profit et le ratio Risque/Récompense."
                  : "Get a clear directional bias, entry level, Stop-Loss, Take-Profit, and Risk/Reward ratio."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14">
        <div className="mb-10 text-center">
          <h2 className="text-xl font-bold text-white sm:text-2xl">
            {isFr ? "Tarifs simples à la carte (USDT TRC20)" : "Simple Pay-As-You-Go Pricing (USDT TRC20)"}
          </h2>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            {isFr ? "Aucun abonnement mensuel. Payez uniquement les crédits que vous utilisez." : "No monthly subscription. Pay only for the credits you use."}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          {CRYPTO_PACKS.map((pack) => (
            <div
              key={pack.id}
              className={`relative flex flex-col justify-between rounded-2xl border p-6 ${
                pack.popular ? "border-gold bg-panelAlt shadow-lg shadow-gold/5" : "border-edge bg-panel"
              }`}
            >
              {pack.popular && (
                <span className="absolute -top-3 right-4 rounded-full bg-gold px-3 py-0.5 text-[11px] font-bold text-ink">
                  {isFr ? "POPULAIRE" : "POPULAR"}
                </span>
              )}

              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">{pack.id}</div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white">${pack.priceUsdt}</span>
                  <span className="text-xs font-medium text-emerald-400">USDT</span>
                </div>
                <div className="mt-3 text-sm font-semibold text-gold">
                  {pack.credits} {isFr ? "Crédits d'analyse IA" : "AI Analysis Credits"}
                </div>
                <ul className="mt-4 space-y-2 text-xs text-gray-300">
                  <li className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-bull shrink-0" />
                    {isFr ? "Validation instantanée sur Tron" : "Instant Tron blockchain verification"}
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck size={14} className="text-bull shrink-0" />
                    {isFr ? "Crédits sans date d'expiration" : "Credits never expire"}
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onOpenRecharge}
                className={`mt-6 w-full rounded-xl py-2.5 text-xs font-bold transition ${
                  pack.popular ? "bg-gold text-ink hover:brightness-110" : "border border-edge bg-ink text-gray-200 hover:border-gold/50 hover:text-gold"
                }`}
              >
                {isFr ? "Choisir ce pack" : "Select Pack"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-edge bg-panel px-4 py-8 text-xs text-muted">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-200">{BRAND_NAME}</span>
            <span>• © {new Date().getFullYear()}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={onOpenDisclaimer} className="flex items-center gap-1.5 text-amber-400 hover:underline">
              <AlertTriangle size={13} />
              {isFr ? "Avertissement Risques & 18+" : "Risk & 18+ Disclaimer"}
            </button>
            <button type="button" onClick={scrollToTop} className="hover:text-gray-200">
              {isFr ? "Haut de page ↑" : "Back to top ↑"}
            </button>
          </div>
        </div>

        <p className="mx-auto mt-4 max-w-6xl text-center text-[11px] leading-relaxed text-muted/70 sm:text-left">
          {isFr
            ? "Avertissement : Le trading sur le Forex, l'Or et les cryptomonnaies comporte un risque élevé de perte en capital et peut engendrer une dépendance similaire aux jeux d'argent. Zonex AI est un outil éducatif d'aide à l'analyse technique et ne fournit aucun conseil financier."
            : "Disclaimer: Trading Forex, Gold, and cryptocurrencies carries a high risk of capital loss and may cause addiction similar to gambling. Zonex AI is an educational technical analysis tool and does not provide financial advice."}
        </p>
      </footer>
    </div>
  );
}
