import { describe, it, expect } from 'vitest'
import { dateTimeLocalValue, minHearingDateTime, todayKey } from '@/lib/dates'

describe('dateTimeLocalValue', () => {
    /**
     * 🔴 The regression this helper exists for. The server keeps hearings at the
     * app timezone (Asia/Riyadh) and serialises them as UTC, so a hearing at
     * 10:00 arrives as `…T07:00:00Z`. The old one-liner —
     * `toISOString().slice(0, 16)` — put **07:00** in the control, and saving a
     * form nobody had touched moved the hearing three hours earlier.
     *
     * The invariant is asserted rather than a literal string, so it holds in
     * whatever zone the test machine runs: a `datetime-local` value has no zone
     * suffix and is therefore read back as LOCAL time. Round-tripping it must
     * land on the same instant the server sent.
     */
    it('round-trips an instant without shifting it', () => {
        const iso = '2026-09-10T07:00:00.000000Z'

        expect(new Date(dateTimeLocalValue(iso)).getTime()).toBe(new Date(iso).getTime())
    })

    it('emits the exact shape a datetime-local control wants', () => {
        expect(dateTimeLocalValue('2026-09-10T07:00:00.000000Z')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    })

    it('returns an empty string for a missing or unparseable value', () => {
        expect(dateTimeLocalValue(null)).toBe('')
        expect(dateTimeLocalValue(undefined)).toBe('')
        expect(dateTimeLocalValue('not a date')).toBe('')
    })
})

describe('minHearingDateTime', () => {
    /** Mirrors HearingController::scheduledAtRule() — the later floor wins. */
    it('floors at today when the case was filed long ago', () => {
        expect(minHearingDateTime('2020-01-01')).toBe(`${todayKey()}T00:00`)
    })

    it('floors at today when the case has no filing date', () => {
        expect(minHearingDateTime(null)).toBe(`${todayKey()}T00:00`)
    })

    /**
     * The server demands STRICTLY after the filing date, and `filed_at` is a
     * calendar date at midnight — so the first admissible minute is 00:01. A
     * floor of midnight would offer one value the server then refuses.
     */
    it('floors just past midnight on a filing date still ahead of us', () => {
        const nextYear = new Date().getFullYear() + 1

        expect(minHearingDateTime(`${nextYear}-06-15`)).toBe(`${nextYear}-06-15T00:01`)
    })

    /** A calendar date must never be shifted by a timezone on the way in. */
    it('reads the filing day from the string, not from a UTC conversion', () => {
        const nextYear = new Date().getFullYear() + 1

        expect(minHearingDateTime(`${nextYear}-01-01T00:00:00.000000Z`)).toBe(`${nextYear}-01-01T00:01`)
    })
})
