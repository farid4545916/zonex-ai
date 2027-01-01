import { RotateCcw, Activity } from 'lucide-react'
import { PAIRS, formatPrice } from '../services/marketApi'
import { BRAND_NAME } from '../config/brand'
import { LANGS } from '../i18n/translations'

const SYMBOLS = Object.keys(PAIRS)
const TIMEFRAMES = ['5m', '15m', '1h', '4h']

// Geometric gold/emerald "Z" formed by a zone rectangle + candlestick wicks.
function ZonexLogo({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {/* Zone box */}
      <rect x="4" y="6" width="24" height="20" rx="3" stroke="#f59e0b" strokeWidth="1.5" opacity="0.35" />
      {/* Diagonal "Z" stroke */}
      <path d="M8 10H24L8 22H24" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Emerald candle accents */}
      <line x1="11" y1="7" x2="11" y2="13" stroke="#10b981" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="21" y1="19" x2="21" y2="25" stroke="#10b981" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function DataBadge({ dataSource, tr }) {
  if (dataSource === 'demo') {
    return (
      <span className="rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
        {tr.demoData}
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1.5 rounded-md border border-bull/30 bg-bull/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-bull">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-bull opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-bull" />
      </span>
      {tr.live}
    </span>
  )
}

export default function Navbar({ symbol, timeframe, price, prevClose, dataSource, lang, onSymbol, onTimeframe, onReset, onLang, tr }) {
  const change = price != null && prevClose ? ((price - prevClose) / prevClose) * 100 : null
  const up = change == null || change >= 0

  return (
    <header className="relative z-20 flex flex-wrap items-center gap-3 border-b border-white/[0.07] bg-[#0d1421]/95 px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.18)] backdrop-blur-xl sm:px-5">
      <div className="mr-auto flex items-center gap-3">
        <ZonexLogo size={26} />
        <div className="flex flex-col leading-tight"><span className="text-sm font-bold tracking-[0.04em] text-white">{BRAND_NAME}</span><span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-500">AI trading intelligence</span></div>
        <DataBadge dataSource={dataSource} tr={tr} />
      </div>

      {/* Language switcher */}
      <div className="flex rounded-lg border border-white/10 bg-[#080f1b] p-0.5">
        {LANGS.map((code) => (
          <button
            key={code}
            onClick={() => onLang(code)}
            className={`rounded-md px-2 py-1 text-xs font-semibold uppercase transition ${
              code === lang ? 'bg-amber-400 text-[#101827]' : 'text-slate-400 hover:text-white'
            }`}
          >
            {code}
          </button>
        ))}
      </div>

      {/* Pair selector */}
      <select
        value={symbol}
        onChange={(e) => onSymbol(e.target.value)}
        className="rounded-lg border border-white/10 bg-[#080f1b] px-2.5 py-1.5 text-sm font-medium focus:border-amber-400/60 focus:outline-none"
      >
        {SYMBOLS.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>

      {/* Timeframe selector */}
      <div className="flex rounded-lg border border-white/10 bg-[#080f1b] p-0.5">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => onTimeframe(tf)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              tf === timeframe ? 'bg-amber-400 text-[#101827]' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tf}
          </button>
        ))}
      </div>

      {/* Price ticker */}
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#080f1b] px-3 py-1.5">
        <Activity size={14} className={up ? 'text-bull' : 'text-bear'} />
        <span className="tabular text-sm font-bold">{price != null ? formatPrice(symbol, price) : '—'}</span>
        {change != null && (
          <span className={`tabular text-xs font-medium ${up ? 'text-bull' : 'text-bear'}`}>
            {up ? '+' : ''}{change.toFixed(2)}%
          </span>
        )}
      </div>

      <button
        onClick={onReset}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#080f1b] px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-bear/40 hover:text-bear"
      >
        <RotateCcw size={14} />
        {tr.resetDrawings}
      </button>
    </header>
  )
}