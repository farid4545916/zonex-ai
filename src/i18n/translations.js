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
    emptyPrompt: (sym) => `Bienvenue ! Comprenez un graphique en un clic : touchez « Analyser la structure ». Vous pouvez aussi demander au co-pilot de lire la structure, marquer la liquidité ou construire un plan sur ${sym}.`,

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

    // Credits badge
    rechargeTooltip: '+ Recharger',

    // Monetization modal (shared)
    modalTitle: 'Recharger vos crédits',
    tabBroker: 'Accès VIP gratuit',
    tabCrypto: 'Recharge crypto instantanée',
    close: 'Fermer',
    currentBalance: (c) => `Solde actuel : ${c} crédits`,
    creditsUnit: 'crédits',

    // Tab 1 — Partner broker free access
    brokerHeadline: (name) => `Obtenez +${25} crédits gratuits via notre partenaire ${name}`,
    brokerStep1Title: 'Ouvrez un compte',
    brokerStep1Body: (name) => `Créez votre compte de trading chez ${name} via notre lien partenaire.`,
    brokerStep2Title: 'Déposez le minimum',
    brokerStep2Body: (min, max) => `Effectuez un dépôt initial de ${min}$ à ${max}$ pour activer l’offre.`,
    brokerStep3Title: 'Entrez votre ID de compte',
    brokerStep3Body: 'Saisissez votre identifiant MT4/MT5 ci-dessous pour débloquer vos crédits.',
    openAccountBtn: (name) => `Ouvrir un compte ${name}`,
    brokerIdPlaceholder: 'Votre ID de compte MT4 / MT5',
    claimBonusBtn: 'Réclamer les crédits',
    claimedAlready: 'Bonus déjà réclamé sur cet appareil.',
    invalidBrokerId: 'Veuillez saisir un ID de compte valide (au moins 4 chiffres).',
    bonusUnlocked: (amount) => `+${amount} crédits ajoutés à votre solde !`,

    // Tab 2 — Crypto top-up
    cryptoHeadline: 'Choisissez un pack de crédits',
    payWith: 'Payer avec USDT (TRC20 / BEP20)',
    mostPopular: 'Le plus populaire',
    selectPackBtn: 'Sélectionner',
    selectedPack: (pack) => `Pack sélectionné : ${pack}`,
    walletAddressLabel: 'Adresse du portefeuille',
    copyBtn: 'Copier',
    copiedBtn: 'Copié !',
    qrPlaceholder: 'Code QR',
    txidLabel: 'Hash de transaction (TxID)',
    txidPlaceholder: 'Collez le TxID de votre paiement TRC20 / BEP20',
    verifyPaymentBtn: 'Vérifier le paiement',
    paymentSubmitted: 'Transaction soumise — vérification en attente.',
    amountDueLabel: 'Montant dû',
    backToPacksBtn: '← Changer de pack',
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
    emptyPrompt: (sym) => `Welcome! Understand a chart in one tap: press “Analyze structure”. You can also ask the co-pilot to read structure, mark liquidity or build a setup for ${sym}.`,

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

    // Credits badge
    rechargeTooltip: '+ Recharge',

    // Monetization modal (shared)
    modalTitle: 'Recharge your credits',
    tabBroker: 'Free VIP Access',
    tabCrypto: 'Instant Crypto Top-Up',
    close: 'Close',
    currentBalance: (c) => `Current balance: ${c} credits`,
    creditsUnit: 'credits',

    // Tab 1 — Partner broker free access
    brokerHeadline: (name) => `Get +25 free credits through our partner ${name}`,
    brokerStep1Title: 'Open an account',
    brokerStep1Body: (name) => `Create your trading account with ${name} via our partner link.`,
    brokerStep2Title: 'Make the minimum deposit',
    brokerStep2Body: (min, max) => `Fund your account with a $${min}–$${max} initial deposit to activate the offer.`,
    brokerStep3Title: 'Enter your Account ID',
    brokerStep3Body: 'Submit your MT4/MT5 account ID below to unlock your credits.',
    openAccountBtn: (name) => `Open ${name} Account`,
    brokerIdPlaceholder: 'Your MT4 / MT5 Account ID',
    claimBonusBtn: 'Claim Credits',
    claimedAlready: 'Bonus already claimed on this device.',
    invalidBrokerId: 'Please enter a valid account ID (at least 4 digits).',
    bonusUnlocked: (amount) => `+${amount} credits added to your balance!`,

    // Tab 2 — Crypto top-up
    cryptoHeadline: 'Choose a credit pack',
    payWith: 'Pay with USDT (TRC20 / BEP20)',
    mostPopular: 'Most Popular',
    selectPackBtn: 'Select',
    selectedPack: (pack) => `Selected pack: ${pack}`,
    walletAddressLabel: 'Wallet address',
    copyBtn: 'Copy',
    copiedBtn: 'Copied!',
    qrPlaceholder: 'QR Code',
    txidLabel: 'Transaction Hash (TxID)',
    txidPlaceholder: 'Paste your TRC20 / BEP20 payment TxID',
    verifyPaymentBtn: 'Verify Payment',
    paymentSubmitted: 'Transaction submitted — verification pending.',
    amountDueLabel: 'Amount due',
    backToPacksBtn: '← Change pack',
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
