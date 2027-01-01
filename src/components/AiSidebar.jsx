import { useState, useRef, useEffect } from 'react'
import { Sparkles, Send, Coins, CheckCircle2, Circle, Loader2, TrendingUp, TrendingDown, Info } from 'lucide-react'
import { formatPrice } from '../services/marketApi'
import { QUICK_ACTION_KEYS } from '../i18n/translations'

function StepRow({ step }) {
  return (
    <li className="flex items-center gap-2 text-sm animate-fadeUp">
      {step.done ? (
        <CheckCircle2 size={16} className="text-bull shrink-0" />
      ) : (
        <Circle size={16} className="text-slate-400/50 shrink-0" />
      )}
      <span className={step.done ? 'text-slate-200' : 'text-slate-400'}>{step.label}</span>
    </li>
  )
}

function PlanCard({ analysis, symbol, tr }) {
  const bullish = analysis.bias === 'bullish'
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#0b1220] p-3 space-y-3 animate-fadeUp">
      <div className={`flex items-center gap-2 text-sm font-semibold ${bullish ? 'text-bull' : 'text-bear'}`}>
        {bullish ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
        {bullish ? tr.bullishSetup : tr.bearishSetup}
        <span className="ml-auto text-xs font-normal text-slate-400">{tr.riskReward} {analysis.riskReward}</span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          [tr.entry, analysis.entry, 'text-amber-300'],
          [tr.stopLoss, analysis.stopLoss, 'text-bear'],
          [tr.takeProfit, analysis.takeProfit, 'text-bull'],
        ].map(([label, val, cls]) => (
          <div key={label} className="rounded-lg bg-[#080f1b]/60 py-2">
            <dt className="text-[10px] uppercase tracking-wide text-slate-400">{label}</dt>
            <dd className={`tabular text-sm font-semibold ${cls}`}>{formatPrice(symbol, val)}</dd>
          </div>
        ))}
      </dl>
      {analysis.zones?.length > 0 && (
        <div className="space-y-1">
          {analysis.zones.map((z, i) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <span className={z.kind === 'demand' ? 'text-bull' : 'text-bear'}>
                {z.kind === 'demand' ? tr.demand : tr.supply}
              </span>
              <span className="tabular text-slate-400">
                {formatPrice(symbol, z.low)} – {formatPrice(symbol, z.high)}
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs leading-relaxed text-slate-300">{analysis.explanation}</p>
    </div>
  )
}

export default function AiSidebar({ symbol, loading, messages, steps, analysis, onSend, credits, tr, onRecharge }) {
  const [input, setInput] = useState('')
  const feedRef = useRef(null)

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, steps, analysis, loading])

  function submit(text) {
    const value = text.trim()
    if (!value || loading) return
    onSend(value)
    setInput('')
  }

  return (
    <aside className="flex h-full flex-col bg-transparent border-t lg:border-t-0 lg:border-l border-white/[0.07]">
      {/* Credits badge */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-amber-300" />
          <h2 className="text-sm font-semibold">{tr.aiCoPilot}</h2>
        </div>
        <button
          onClick={onRecharge}
          title={tr.rechargeTooltip}
          aria-label={tr.rechargeTooltip}
          className="group relative flex items-center gap-1.5 rounded-full bg-[#080f1b] px-2.5 py-1 text-xs font-medium text-amber-300 border border-amber-400/20 transition hover:border-amber-300/60 hover:bg-amber-400/10"
        >
          <Coins size={13} />
          <span className="tabular">{credits.toFixed(2)} {tr.credits}</span>
          {/* Hover tooltip: "+ Recharge" */}
          <span className="pointer-events-none absolute right-0 top-full z-10 mt-1.5 whitespace-nowrap rounded-md border border-white/[0.07] bg-[#0b1220] px-2 py-1 text-[10px] font-semibold text-slate-200 opacity-0 shadow-lg transition group-hover:opacity-100">
            {tr.rechargeTooltip}
          </span>
        </button>
      </div>

      {/* Chat feed */}
      <div ref={feedRef} className="scroll-thin flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 && !loading && (
          <div className="flex h-full flex-col items-center justify-center text-center gap-2 px-4">
            <Sparkles size={28} className="text-amber-300/40" />
            <p className="text-sm text-slate-400">{tr.emptyPrompt(symbol)}</p>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-[92%] whitespace-pre-line rounded-xl px-3 py-2 text-sm leading-relaxed animate-fadeUp ${
              m.role === 'user'
                ? 'ml-auto bg-amber-400/15 text-amber-300 border border-amber-400/20'
                : 'bg-[#0b1220] text-slate-200 border border-white/[0.07]'
            }`}
          >
            {m.text}
          </div>
        ))}

        {/* Progressive checklist while analysing */}
        {(loading || steps.length > 0) && (
          <div className="rounded-xl border border-white/[0.07] bg-[#0b1220] p-3 animate-fadeUp">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-slate-400">
              {loading ? <Loader2 size={14} className="animate-spin text-amber-300" /> : <CheckCircle2 size={14} className="text-bull" />}
              {tr.analysisProgress}
            </div>
            <ul className="space-y-1.5">
              {steps.map((s, i) => (
                <StepRow key={i} step={s} />
              ))}
            </ul>
          </div>
        )}

        {analysis && <PlanCard analysis={analysis} symbol={symbol} tr={tr} />}
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-2 px-4 pb-2">
        {QUICK_ACTION_KEYS.map((key) => (
          <button
            key={key}
            onClick={() => submit(tr[key])}
            disabled={loading}
            className="rounded-full border border-white/[0.07] bg-[#0b1220] px-3 py-1 text-xs text-slate-400 transition hover:border-amber-300/40 hover:text-amber-300 disabled:opacity-40 disabled:pointer-events-none"
          >
            {tr[key]}
          </button>
        ))}
      </div>

      {/* Input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit(input)
        }}
        className="flex items-center gap-2 px-4 pb-3 pt-1"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tr.askPlaceholder(symbol)}
          className="flex-1 rounded-lg border border-white/[0.07] bg-[#080f1b] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-400/50 focus:border-amber-300/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-[#101827] transition hover:bg-amber-400/85 disabled:opacity-40 disabled:pointer-events-none"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
          {tr.analyzeBtn}
        </button>
      </form>

      {/* Disclaimer */}
      <div className="flex items-start gap-2 border-t border-white/[0.07] px-4 py-2.5 text-[11px] leading-snug text-slate-400/70">
        <Info size={13} className="mt-0.5 shrink-0" />
        <span>{tr.disclaimer}</span>
      </div>
    </aside>
  )
}