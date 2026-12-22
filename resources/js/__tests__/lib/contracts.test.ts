import { describe, it, expect } from 'vitest'
import { computeSchedule, formatMoney, VAT_RATE } from '@/lib/contracts'

describe('computeSchedule', () => {
  it('splits 75,000 (VAT exclusive) into 3 equal installments of 28,750', () => {
    const s = computeSchedule(75000, false, 3)
    expect(s.rows).toHaveLength(3)
    s.rows.forEach((r) => {
      expect(r.net).toBe(25000)
      expect(r.tax).toBe(3750)
      expect(r.total).toBe(28750)
    })
    expect(s.netTotal).toBe(75000)
    expect(s.taxTotal).toBe(11250)
    expect(s.grandTotal).toBe(86250)
  })

  it('extracts VAT from a tax-inclusive amount', () => {
    const s = computeSchedule(86250, true, 3)
    expect(s.netTotal).toBe(75000)
    expect(s.grandTotal).toBe(86250)
    s.rows.forEach((r) => expect(r.total).toBe(28750))
  })

  it('handles a single tax-inclusive installment (28,750 → 25,000 + 3,750)', () => {
    const s = computeSchedule(28750, true, 1)
    expect(s.rows).toHaveLength(1)
    expect(s.rows[0].net).toBe(25000)
    expect(s.rows[0].tax).toBe(3750)
    expect(s.rows[0].total).toBe(28750)
  })

  it('changing the installment count changes the number of rows', () => {
    expect(computeSchedule(75000, false, 1).rows).toHaveLength(1)
    expect(computeSchedule(75000, false, 4).rows).toHaveLength(4)
    expect(computeSchedule(75000, false, 6).rows).toHaveLength(6)
  })

  it('toggling tax-inclusive recalculates the net total', () => {
    const exclusive = computeSchedule(75000, false, 1)
    const inclusive = computeSchedule(75000, true, 1)
    expect(exclusive.netTotal).toBe(75000)
    expect(inclusive.netTotal).toBeCloseTo(65217.39, 2)
    expect(exclusive.netTotal).not.toBe(inclusive.netTotal)
  })

  it('puts the rounding remainder on the last installment so parts reconcile', () => {
    const s = computeSchedule(100000, false, 3)
    expect(s.rows.map((r) => r.net)).toEqual([33333.33, 33333.33, 33333.34])
    const sum = s.rows.reduce((acc, r) => acc + r.net, 0)
    expect(Math.round(sum * 100) / 100).toBe(100000)
  })

  it('a tax-inclusive amount is paid exactly — 1,000 over 3 sums to 1,000.00', () => {
    const s = computeSchedule(1000, true, 3)
    const halalas = s.rows.reduce((acc, r) => acc + Math.round(r.total * 100), 0)
    expect(halalas).toBe(100000)
    expect(s.grandTotal).toBe(1000)
    s.rows.forEach((r) => expect(Math.round((r.net + r.tax) * 100)).toBe(Math.round(r.total * 100)))
  })

  it('treats empty / invalid amounts as zero', () => {
    const s = computeSchedule(0, false, 3)
    expect(s.grandTotal).toBe(0)
    expect(s.rows).toHaveLength(3)
  })

  it('exposes the Saudi VAT rate as 15%', () => {
    expect(VAT_RATE).toBe(0.15)
  })
})

describe('formatMoney', () => {
  it('formats numbers with thousands separators and 2 decimals', () => {
    expect(formatMoney(75000)).toBe('75,000.00')
    expect(formatMoney(28750.5)).toBe('28,750.50')
  })

  it('accepts decimal strings from the API', () => {
    expect(formatMoney('25000.00')).toBe('25,000.00')
    expect(formatMoney('86250')).toBe('86,250.00')
  })

  it('falls back to 0.00 for non-numeric input', () => {
    expect(formatMoney('abc')).toBe('0.00')
  })
})
