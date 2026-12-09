import { isBacWaterProduct } from './bac-water-upsell'
import { bogoFreeQty } from './pricing'

/** Mois de Noël / Christmas Month 2×1 — one free unit per paid unit; bacteriostatic water is excluded. */
export function bogoFreeQtyForItem(item, paidQty) {
  if (!item || isBacWaterProduct(item)) return 0
  return bogoFreeQty(paidQty ?? item.qty)
}

export function isBlackMonthEligible(item) {
  return !!item && !isBacWaterProduct(item)
}