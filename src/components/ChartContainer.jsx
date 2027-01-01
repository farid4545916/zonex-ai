import { useEffect, useRef, useCallback } from 'react'
import { createChart, CandlestickSeries, HistogramSeries, createSeriesMarkers, LineStyle } from 'lightweight-charts'
import { fetchCandles, refreshLatestCandle } from '../services/marketApi'

const POLL_INTERVAL_MS = 5000

export default function ChartContainer({ symbol, timeframe, analysis, onTick, containerRef }) {
  const chartRef = useRef(null)
  const seriesRef = useRef(null)
  const volumeRef = useRef(null)
  const markersPluginRef = useRef(null)
  const priceLinesRef = useRef([])
  const candlesRef = useRef([])
  const pollTimerRef = useRef(null)

  // ── Init chart once ──────────────────────────────────────────────────────────
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const chart = createChart(el, {
      layout: {
        background: { color: '#101827' },
        textColor: '#8b93a7',
        fontSize: 12,
      },
      grid: {
        vertLines: { color: '#1c293b' },
        horzLines: { color: '#1c293b' },
      },
      crosshair: { mode: 0 },
      rightPriceScale: { borderColor: '#273449' },
      timeScale: { borderColor: '#273449', timeVisible: true, secondsVisible: false },
      autoSize: true,
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b98155',
      wickDownColor: '#ef444455',
    })

    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    })
    volSeries.priceScale().applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } })

    chartRef.current = chart
    seriesRef.current = candleSeries
    volumeRef.current = volSeries
    markersPluginRef.current = createSeriesMarkers(candleSeries, [])

    return () => {
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      volumeRef.current = null
      markersPluginRef.current = null
    }
  }, [containerRef])

  // ── Load data when symbol/timeframe changes + start/stop polling ─────────────
  useEffect(() => {
    let cancelled = false

    async function load() {
      const { candles, source } = await fetchCandles(symbol, timeframe, 300)
      if (cancelled || !seriesRef.current) return
      candlesRef.current = candles
      seriesRef.current.setData(candles.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })))
      volumeRef.current.setData(
        candles.map((c) => ({
          time: c.time,
          value: c.volume,
          color: c.close >= c.open ? '#10b98144' : '#ef444444',
        })),
      )
      chartRef.current?.timeScale().fitContent()
      onTick?.(candles[candles.length - 1].close, candles, source)

      // Poll every 5s for live feeds only
      if (pollTimerRef.current) clearInterval(pollTimerRef.current)
      if (source !== 'demo') {
        pollTimerRef.current = setInterval(async () => {
          if (cancelled || !seriesRef.current) return
          try {
            const latest = await refreshLatestCandle(symbol, timeframe)
            if (!latest) return
            const arr = candlesRef.current
            if (arr[arr.length - 1].time === latest.time) {
              // Update forming bar in-place
              arr[arr.length - 1] = latest
            } else {
              // New bar opened — append and drop oldest
              arr.push(latest)
              if (arr.length > 300) arr.shift()
            }
            seriesRef.current.setData(arr.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })))
            volumeRef.current.setData(
              arr.map((c) => ({
                time: c.time,
                value: c.volume,
                color: c.close >= c.open ? '#10b98144' : '#ef444444',
              })),
            )
            onTick?.(latest.close, arr, source)
          } catch (err) {
            console.warn('[ChartContainer] poll failed:', err.message)
          }
        }, POLL_INTERVAL_MS)
      }
    }

    load()
    return () => {
      cancelled = true
      if (pollTimerRef.current) clearInterval(pollTimerRef.current)
    }
  }, [symbol, timeframe, onTick])

  // ── Draw / clear AI overlays when analysis arrives ───────────────────────────
  useEffect(() => {
    const series = seriesRef.current
    if (!series) return

    // Remove previous price lines
    for (const pl of priceLinesRef.current) series.removePriceLine(pl)
    priceLinesRef.current = []

    if (!analysis) {
      markersPluginRef.current?.setMarkers([])
      return
    }

    const { entry, stopLoss, takeProfit, markers } = analysis

    const addLine = (opts) => {
      const pl = series.createPriceLine(opts)
      priceLinesRef.current.push(pl)
    }

    addLine({
      price: entry,
      color: '#f59e0b',
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      axisLabelVisible: true,
      title: 'ENTRY',
    })
    addLine({
      price: stopLoss,
      color: '#ef4444',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'SL',
    })
    addLine({
      price: takeProfit,
      color: '#10b981',
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      axisLabelVisible: true,
      title: 'TP',
    })

    if (markers?.length) {
      markersPluginRef.current?.setMarkers(markers)
    }
  }, [analysis])

  // ── Reset drawings handler exposed via prop ──────────────────────────────────
  const resetDrawings = useCallback(() => {
    const series = seriesRef.current
    if (!series) return
    for (const pl of priceLinesRef.current) series.removePriceLine(pl)
    priceLinesRef.current = []
    markersPluginRef.current?.setMarkers([])
  }, [])

  // Expose resetDrawings to parent via a ref-like pattern
  useEffect(() => {
    if (containerRef.current) containerRef.current.__resetDrawings = resetDrawings
  }, [resetDrawings, containerRef])

  return <div ref={containerRef} className="w-full h-full min-h-[320px]" />
}