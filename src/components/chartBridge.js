// Imperative bridge so App can clear chart drawings without re-rendering the chart.
export function resetChartDrawings(chartEl) {
  chartEl?.__resetDrawings?.()
}