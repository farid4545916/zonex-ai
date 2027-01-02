import { useState, useRef, useCallback, useEffect } from 'react'
import Navbar from './components/Navbar'
import ChartContainer from './components/ChartContainer'
import { resetChartDrawings } from './components/chartBridge'
import AiSidebar from './components/AiSidebar'
import MonetizationModal from './components/MonetizationModal'
import RiskDisclaimerModal from './components/RiskDisclaimerModal'
import { fetchCandles } from './services/marketApi'
import { analyzeMarket, CREDIT_COST } from './services/aiAnalyzer'
import { loadLang, saveLang, t, STEP_KEYS } from './i18n/translations'
import AccessGate from './components/AccessGate'
import { getToken, readCredits, signOut, useCredit } from './services/supabase'

export default function App() {
  const [lang, setLang] = useState(loadLang)
  const tr = t(lang)
  const [showMonetize, setShowMonetize] = useState(false)

  const [symbol, setSymbol] = useState('XAUUSD')
  const [timeframe, setTimeframe] = useState('15m')
  const [price, setPrice] = useState(null)
  const [prevClose, setPrevClose] = useState(null)
  const [dataSource, setDataSource] = useState('demo')

  const [credits, setCredits] = useState(0)
  const [gate, setGate] = useState('login')
  const [messages, setMessages] = useState([])
  const [steps, setSteps] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(false)

  const [tab, setTab] = useState('chart')
  const chartElRef = useRef(null)
  const candlesRef = useRef([])

  useEffect(() => {
    async function init() {
      try {
        const token = await getToken()
        if (!token) return setGate('login')
        const solde = await readCredits(token)
        setCredits(solde)
        setGate(solde < CREDIT_COST ? 'locked' : null)
      } catch {
        signOut()
        setGate('login')
      }
    }
    init()
  }, [])

  function logout() {
    signOut()
    window.location.reload()
  }

  function changeLang(next) {
    setLang(next)
    saveLang(next)
    document.documentElement.lang = next
  }

  const handleTick = useCallback(async (close, candles, source) => {
    setPrice(close)
    setDataSource(source)
    if (candles?.length) {
      candlesRef.current = candles
      setPrevClose(candles[Math.max(0, candles.length - 21)]?.close ?? null)
    }
  }, [])

  function changeSymbol(next) {
    if (next === symbol) return
    setSymbol(next)
    setAnalysis(null)
    setSteps([])
    resetChartDrawings(chartElRef.current)
  }

  function changeTimeframe(next) {
    if (next === timeframe) return
    setTimeframe(next)
    setAnalysis(null)
    setSteps([])
    resetChartDrawings(chartElRef.current)
  }

  function handleReset() {
    resetChartDrawings(chartElRef.current)
    setAnalysis(null)
    setSteps([])
  }

  async function runAnalysis(prompt) {
    if (loading) return
    if (credits < CREDIT_COST) return setGate('locked')
    if (!candlesRef.current.length) {
      const { candles } = await fetchCandles(symbol, timeframe, 300)
      candlesRef.current = candles
    }

    // Le serveur retire le crédit avant de lancer l'analyse.
    setLoading(true)
    try {
      setCredits(await useCredit())
    } catch (err) {
      setLoading(false)
      if (err.message === 'NO_CREDITS') return setGate('locked')
      if (err.message === 'NO_SESSION') return setGate('login')
      setMessages((m) => [...m, { role: 'assistant', text: lang === 'fr' ? 'Connexion au serveur impossible. Réessayez.' : 'Server unreachable. Please retry.' }])
      return
    }

    setMessages((m) => [...m, { role: 'user', text: prompt }])
    setLoading(true)
    setAnalysis(null)

    const pending = analyzeMarket(candlesRef.current, symbol, prompt, lang)
    const fresh = STEP_KEYS.map((key) => ({ label: tr[key], done: false }))
    setSteps(fresh)

    for (let i = 0; i < fresh.length; i++) {
      await new Promise((r) => setTimeout(r, 550))
      setSteps((prev) => prev.map((s, j) => (j <= i ? { ...s, done: true } : s)))
    }

    const result = await pending
    setAnalysis(result)

    const biasLabel = result.bias === 'bearish' ? tr.biasBearish : tr.biasBullish
    let statusText
    if (result.source === 'gemini') {
      statusText = tr.doneGemini(biasLabel, symbol)
    } else if (result.source === 'gemini-fallback') {
      statusText = tr.geminiError(result.apiError || 'unknown')
    } else {
      statusText = tr.doneLocal(biasLabel, symbol)
    }
    setMessages((m) => [...m, { role: 'assistant', text: statusText }])
    setLoading(false)
  }

  return (
    <div className="flex h-full flex-col bg-ink text-gray-100">
      <Navbar
        symbol={symbol}
        timeframe={timeframe}
        price={price}
        prevClose={prevClose}
        dataSource={dataSource}
        lang={lang}
        onSymbol={changeSymbol}
        onTimeframe={changeTimeframe}
        onReset={handleReset}
        onLang={changeLang}
        tr={tr}
      />

      <main className="flex min-h-0 flex-1 flex-col gap-4 bg-[#090e18] p-3 sm:p-4 xl:flex-row xl:gap-5 xl:p-5">
        <div className="flex gap-2 xl:hidden">
          {[['chart', lang === 'fr' ? 'Graphique' : 'Chart'], ['ai', lang === 'fr' ? 'Analyse' : 'Analysis']].map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${tab === id ? 'bg-amber-400 text-[#101827]' : 'bg-[#101827] text-slate-300'}`}>
              {label}
            </button>
          ))}
        </div>

        <section className={`${tab === 'chart' ? 'flex' : 'hidden'} xl:flex min-h-[420px] min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101827] shadow-[0_18px_60px_rgba(0,0,0,0.22)] xl:min-h-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.7)]" />
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/80">{lang === 'fr' ? 'Espace de marché' : 'Market workspace'}</span>
              </div>
              <h1 className="mt-1 text-lg font-semibold tracking-tight text-white sm:text-xl">{symbol} <span className="ml-1 text-sm font-medium text-slate-400">/ {timeframe}</span></h1>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#0b1220] px-3 py-2 text-xs text-slate-400">
              <span className="text-slate-400">{lang === 'fr' ? 'Moteur' : 'Engine'}</span>
              <span className="font-semibold text-slate-200">Zonex Intelligence</span>
              <span className="ml-1 rounded-md bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300">AI</span>
            </div>
          </div>
          <div className="relative min-h-0 flex-1 p-1 sm:p-2">
            <ChartContainer
              containerRef={chartElRef}
              symbol={symbol}
              timeframe={timeframe}
              analysis={analysis}
              onTick={handleTick}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5 text-[10px] text-slate-400 sm:px-5">
            <span>{lang === 'fr' ? 'Analyse technique assistée par IA' : 'AI-assisted technical analysis'}</span>
            <span className="font-medium tracking-wide text-slate-400">ZONEX AI TERMINAL</span>
          </div>
        </section>

        <section className={`${tab === 'ai' ? 'block' : 'hidden'} xl:block min-h-[480px] overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101827] shadow-[0_18px_60px_rgba(0,0,0,0.22)] xl:min-h-0 xl:w-[370px] xl:flex-none`}>
          <AiSidebar
            symbol={symbol}
            loading={loading}
            messages={messages}
            steps={steps}
            analysis={analysis}
            credits={credits}
            onSend={runAnalysis}
            onRecharge={() => setShowMonetize(true)}
            tr={tr}
          />
        </section>
      </main>

      <MonetizationModal
        open={showMonetize}
        onClose={() => setShowMonetize(false)}
        lang={lang}
      />

      <AccessGate mode={gate} lang={lang} onLogout={logout} />

      <RiskDisclaimerModal lang={lang} />
    </div>
  )
}
