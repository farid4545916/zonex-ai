// Central monetization configuration for Zonex AI.
// Edit these values to change broker partnership, wallet and pricing packs.

export const BROKER_NAME = 'Exness'
export const BROKER_AFFILIATE_URL = 'https://exness-track.com'
export const BROKER_MIN_DEPOSIT_USD = 50
export const BROKER_MAX_DEPOSIT_USD = 100
export const BROKER_BONUS_CREDITS = 25

export const USDT_WALLET_ADDRESS = 'TPE2Cfdqsmg9oSL7KxC5LqUGi6x4iV1qw8'

export const CRYPTO_PACKS = [
  { id: 'starter', credits: 30, priceUsdt: 12, popular: false },
  { id: 'pro', credits: 100, priceUsdt: 29, popular: true },
  { id: 'vip', credits: 500, priceUsdt: 79, popular: false },
]

// localStorage keys (single source of truth so App / Modal never drift).
export const CREDITS_STORAGE_KEY = 'zonex_credits'
export const BROKER_CLAIM_STORAGE_KEY = 'zonex_broker_claimed'
export const START_CREDITS = 3.0