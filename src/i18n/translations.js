// Lightweight bilingual dictionary + persisted language state (FR default).
const STORAGE_KEY = 'zonex-lang'

export const LANGS = ['fr', 'en']

const STRINGS = {
  fr: {
    // Navbar
    tagline: 'Co-Pilot IA de liquidité et graphiques',
    resetDrawings: 'Réinitialiser les tracés',
    live: 'En direct',
    demoData: 'Données démo',

    // Sidebar header
    aiCoPilot: 'Co-Pilot IA',
    credits: 'Crédits',

    // Empty state
    emptyPrompt: (sym) => `Demandez au co-pilot de lire la structure, marquer la liquidité ou construire un plan sur ${sym}.`,

    // Progress
    analysisProgress: 'Progression de l’analyse',

    // Checklist steps (also fed to Gemini/local engine)
    stepStructure: 'Lire la structure 1h, 15m, 5m',
    stepLiquidity: 'Évaluer les zones de liquidité et déséquilibres',
    stepLevels: 'Marquer les niveaux clés support / résistance',
    stepSetup: 'Valider le plan de trade et le risque',

    // Quick actions
    qaAnalyzeStructure: 'Analyser la structure',
    qaLiquidityZones: 'Zones de liquidité',
    qaTradeSetup: 'Générer un plan de trade',

    // Setup card
    bullishSetup: 'SCÉNARIO HAUSSIER',
    bearishSetup: 'SCÉNARIO BAISSIER',
    entry: 'ENTRÉE',
    stopLoss: 'STOP LOSS',
    takeProfit: 'OBJECTIF (TP)',
    demand: 'Demande',
    supply: 'Offre',
    riskReward: 'R:R',

    // Input bar
    askPlaceholder: (sym) => `Posez une question sur ${sym}…`,
    analyzeBtn: 'Analyser',

    // Disclaimer
    disclaimer: 'L’analyse IA est fournie à titre éducatif uniquement. Vérifiez les niveaux avant de placer un ordre.',

    // Status messages (App.jsx)
    outOfCredits: 'Plus de crédits — rechargez pour lancer une autre analyse.',
    doneGemini: (bias, sym) => `Terminé — biais ${bias} sur ${sym} (Gemini IA actif). Niveaux tracés sur le graphique.`,
    geminiError: (msg) => `Erreur API Gemini : ${msg}\n\nRepli sur le moteur technique local pour cette analyse.`,
    doneLocal: (bias, sym) => `Terminé — biais ${bias} sur ${sym} (moteur technique local — aucune clé Gemini configurée). Niveaux tracés sur le graphique.`,
    biasBullish: 'HAUSSIER',
    biasBearish: 'BAISSIER',

    // AI output language directive sent alongside the prompt
    respondIn: 'Réponds exclusivement en français.',
  },

  en: {
    // Navbar
    tagline: 'AI Liquidity & Chart Co-Pilot',
    resetDrawings: 'Reset Drawings',
    live: 'Live',
    demoData: 'Demo Data',

    // Sidebar header
    aiCoPilot: 'AI Co-Pilot',
    credits: 'Credits',

    // Empty state
    emptyPrompt: (sym) => `Ask the co-pilot to read structure, mark liquidity or build a setup for ${sym}.`,

    // Progress
    analysisProgress: 'Analysis progress',

    // Checklist steps
    stepStructure: 'Read 1h, 15m, 5m structure',
    stepLiquidity: 'Weigh liquidity zones & imbalances',
    stepLevels: 'Mark key support / resistance levels',
    stepSetup: 'Validate trade setup & risk',

    // Quick actions
    qaAnalyzeStructure: 'Analyze Market Structure',
    qaLiquidityZones: 'Find Liquidity Zones',
    qaTradeSetup: 'Generate Trade Setup',

    // Setup card
    bullishSetup: 'BULLISH SETUP',
    bearishSetup: 'BEARISH SETUP',
    entry: 'ENTRY',
    stopLoss: 'STOP LOSS',
    takeProfit: 'TAKE PROFIT',
    demand: 'Demand',
    supply: 'Supply',
    riskReward: 'R:R',

    // Input bar
    askPlaceholder: (sym) => `Ask about ${sym}…`,
    analyzeBtn: 'Analyze',

    // Disclaimer
    disclaimer: 'AI analysis is for educational purposes only. Verify levels before placing orders.',

    // Status messages
    outOfCredits: 'Out of credits — top up to run another analysis.',
    doneGemini: (bias, sym) => `Done — ${bias} bias on ${sym} (Gemini AI active). Levels are drawn on the chart.`,
    geminiError: (msg) => `Gemini API error: ${msg}\n\nFell back to local technical engine for this analysis.`,
    doneLocal: (bias, sym) => `Done — ${bias} bias on ${sym} (local technical engine — no Gemini key configured). Levels are drawn on the chart.`,
    biasBullish: 'BULLISH',
    biasBearish: 'BEARISH',

    // AI output language directive
    respondIn: 'Respond exclusively in English.',
  },
}

export function loadLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && LANGS.includes(saved)) return saved
  } catch {
    /* SSR / privacy mode */
  }
  return 'fr'
}

export function saveLang(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* ignore */
  }
}

/** Returns the string table for a given language code. */
export function t(lang) {
  return STRINGS[lang] || STRINGS.fr
}

/** Ordered checklist step keys so both UI and analyzer stay in sync. */
export const STEP_KEYS = ['stepStructure', 'stepLiquidity', 'stepLevels', 'stepSetup']

export const QUICK_ACTION_KEYS = ['qaAnalyzeStructure', 'qaLiquidityZones', 'qaTradeSetup']