import { useState, useRef, useCallback, useEffect } from 'react'
import Navbar from './components/Navbar'
import ChartContainer from './components/ChartContainer'
import { resetChartDrawings } from './components/chartBridge'
import AiSidebar from './components/AiSidebar'
import MonetizationModal from './components/MonetizationModal'
import RiskDisclaimerModal from './components/RiskDisclaimerModal'
import LandingSections from './components/LandingSections'
import { fetchCandles } from './services/marketApi'
import { analyzeMarket, CREDIT_COST } from './services/aiAnalyzer'
import { loadLang, saveLang, t, STEP_KEYS } from './i18n/translations'
import { CREDITS_STORAGE_KEY, START_CREDITS } from './config/monetization'

function loadCredits() {
  try {
    const raw = localStorage.getItem(CREDITS_STORAGE_KEY)
    const n = Number(raw)
    if (Number.isFinite(n) && n >= 0) return n
  } catch {
    /* ignore */
  }
  return START_CREDITS
}

export default function App() {
  const [lang, setLang] = useState(loadLang)
  const tr = t(lang)
  const [showMonetize, setShowMonetize] = useState(false)

  const [symbol, setSymbol] = useState('XAUUSD')
  const [timeframe, setTimeframe] = useState('15m')
  const [price, setPrice] = useState(null)
  const [prevClose, setPrevClose] = useState(null)
  const [dataSource, setDataSource] = useState('demo')

  const [credits, setCredits] = useState(loadCredits)
  const [messages, setMessages] = useState([])
  const [steps, setSteps] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(false)

  const chartElRef = useRef(null)
  const candlesRef = useRef([])

  useEffect(() => {
    try {
      localStorage.setItem(CREDITS_STORAGE_KEY, String(credits))
    } catch {
      /* ignore */
    }
  }, [credits])

  function addCredits(amount) {
    setCredits((c) => +(c + amount).toFixed(2))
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

  function reopenDisclaimer() {
    try {
      localStorage.removeItem('zonex_risk_accepted_v2')
    } catch {
      /* ignore */
    }
    window.location.reload()
  }

  async function runAnalysis(prompt) {
    if (loading) return
    if (credits < CREDIT_COST) {
      setMessages((m) => [...m, { role: 'assistant', text: tr.outOfCredits }])
      setShowMonetize(true)
      return
    }
    if (!candlesRef.current.length) {
      const { candles } = await fetchCandles(symbol, timeframe, 300)
      candlesRef.current = candles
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
    setCredits((c) => Math.max(0, +(c - CREDIT_COST).toFixed(2)))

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
    <div className="min-h-screen flex flex-col bg-ink text-gray-100">
      <div className="flex h-screen flex-col">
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

        <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <section className="flex min-h-[50vh] flex-1 flex-col lg:min-h-0 lg:w-[70%] lg:flex-none">
            <ChartContainer
              containerRef={chartElRef}
              symbol={symbol}
              timeframe={timeframe}
              analysis={analysis}
              onTick={handleTick}
            />
          </section>

          <section className="min-h-0 flex-1 lg:h-auto lg:w-[30%] lg:flex-none">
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
      </div>

      <LandingSections
        lang={lang}
        onOpenRecharge={() => setShowMonetize(true)}
        onOpenDisclaimer={reopenDisclaimer}
      />

      <MonetizationModal
        open={showMonetize}
        onClose={() => setShowMonetize(false)}
        credits={credits}
        lang={lang}
        tr={tr}
        onAddCredits={addCredits}
      />

      <RiskDisclaimerModal lang={lang} />
    </div>
  )
}
