import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useUnreadCount } from '@/lib/useUnreadCount'

/**
 * The polling engine's guard.
 *
 * Before this file the loop was entirely untested — there were no fake timers
 * anywhere in the project, and the `fetch` stub in the bell's spec existed only
 * so the interval could not explode if it ever fired. Every saving claimed for
 * this rework (hidden tabs cost nothing, idle tabs back off, five tabs make one
 * request) is a behaviour of this hook, so it is asserted here rather than
 * assumed.
 */

const ENDPOINT = '/notifications/unread-count'
const SCOPE = 'staff:u-1'
const KEY = `unread:${SCOPE}`

const BASE = 30_000
const CEIL = 300_000

/** A 200 carrying a count. */
function ok(count: number) {
    return { ok: true, status: 200, json: () => Promise.resolve({ count }) }
}

/** A 304 — "nothing changed", which the hook reads as "ask less often". */
function notModified() {
    return { ok: false, status: 304, json: () => Promise.resolve(undefined) }
}

let fetchMock: ReturnType<typeof vi.fn>
let hidden = false

function setHidden(value: boolean) {
    hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
    vi.useFakeTimers()

    hidden = false
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true, writable: true })

    window.localStorage.clear()

    fetchMock = vi.fn().mockResolvedValue(ok(0))
    vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

/** Advance timers and let the awaited fetch chain settle. */
async function advance(ms: number) {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms)
    })
}

function mount(initial = 0) {
    return renderHook(() => useUnreadCount({ endpoint: ENDPOINT, scope: SCOPE, initial }))
}

describe('useUnreadCount', () => {
    it('renders the server-provided count in the first frame, before any request', () => {
        const { result } = mount(7)

        expect(result.current.count).toBe(7)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('polls after the base interval', async () => {
        mount()

        await advance(BASE)

        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(fetchMock.mock.calls[0][0]).toBe(ENDPOINT)
    })

    it('sends the last known count as If-None-Match', async () => {
        mount(4)

        await advance(BASE)

        const headers = fetchMock.mock.calls[0][1].headers
        expect(headers['If-None-Match']).toBe('"4"')
    })

    /* ── Visibility ────────────────────────────────────────────────────── */

    it('🔴 never polls while the tab is hidden', async () => {
        setHidden(true)
        mount()

        // Ten minutes of a backgrounded tab.
        await advance(BASE * 20)

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('🔴 polls immediately when the tab becomes visible again', async () => {
        setHidden(true)
        mount()
        await advance(BASE * 4)
        expect(fetchMock).not.toHaveBeenCalled()

        await act(async () => {
            setHidden(false)
            await vi.advanceTimersByTimeAsync(0)
        })

        // No waiting for the next tick — the number is right before the user looks.
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    /* ── Back-off ──────────────────────────────────────────────────────── */

    it('🔴 doubles the interval while nothing changes, and stops at the ceiling', async () => {
        fetchMock.mockResolvedValue(notModified())
        mount()

        await advance(BASE)          // t=30s   → 1st poll, next in 60s
        expect(fetchMock).toHaveBeenCalledTimes(1)

        await advance(59_000)        // not yet
        expect(fetchMock).toHaveBeenCalledTimes(1)

        await advance(1_000)         // t=90s   → 2nd poll, next in 120s
        expect(fetchMock).toHaveBeenCalledTimes(2)

        await advance(120_000)       // t=210s  → 3rd poll, next in 240s
        expect(fetchMock).toHaveBeenCalledTimes(3)

        await advance(240_000)       // 4th poll, next in CEIL (300s)
        expect(fetchMock).toHaveBeenCalledTimes(4)

        // The ceiling holds: an hour of silence must not exceed ~12 more polls.
        await advance(CEIL * 12)
        expect(fetchMock).toHaveBeenCalledTimes(16)
    })

    it('🔴 snaps back to the base interval as soon as the count changes', async () => {
        fetchMock.mockResolvedValue(notModified())
        const { result } = mount(0)

        await advance(BASE)      // back-off → 60s
        await advance(60_000)    // back-off → 120s
        expect(fetchMock).toHaveBeenCalledTimes(2)

        fetchMock.mockResolvedValue(ok(3))
        await advance(120_000)   // 3rd poll returns a NEW count
        expect(fetchMock).toHaveBeenCalledTimes(3)
        // No waitFor: advanceTimersByTimeAsync already flushed the fetch chain,
        // and waitFor's own timers deadlock against the fake clock.
        expect(result.current.count).toBe(3)

        // Attentive again: the next poll is 30s away, not 240s.
        fetchMock.mockResolvedValue(notModified())
        await advance(BASE)
        expect(fetchMock).toHaveBeenCalledTimes(4)
    })

    it('backs off on a server error instead of hammering', async () => {
        fetchMock.mockResolvedValue({ ok: false, status: 500, json: () => Promise.resolve({}) })
        mount()

        await advance(BASE)
        expect(fetchMock).toHaveBeenCalledTimes(1)

        await advance(BASE)       // would be a 2nd poll at a fixed rate
        expect(fetchMock).toHaveBeenCalledTimes(1)

        await advance(BASE)       // 60s total → 2nd poll
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    /* ── Cross-tab coordination ────────────────────────────────────────── */

    it('🔴 adopts a sibling tab\'s fresh result without touching the network', async () => {
        const { result } = mount(0)

        // Tabs are staggered in practice: a sibling polls a second before we do.
        // (Date.now() is under fake timers too, so the value must be written at
        // the simulated moment the sibling would really have written it.)
        await advance(BASE - 1_000)
        window.localStorage.setItem(KEY, JSON.stringify({ count: 9, at: Date.now() }))

        await advance(1_000)

        expect(fetchMock).not.toHaveBeenCalled()
        expect(result.current.count).toBe(9)
    })

    it('ignores a sibling result that has gone stale', async () => {
        mount(0)

        // Written 30s before our tick — older than SHARED_TTL, so it is not trusted.
        window.localStorage.setItem(KEY, JSON.stringify({ count: 9, at: Date.now() }))
        await advance(BASE)

        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('🔴 updates from another tab\'s storage event with no request of its own', async () => {
        const { result } = mount(0)

        await act(async () => {
            window.localStorage.setItem(KEY, JSON.stringify({ count: 5, at: Date.now() }))
            window.dispatchEvent(new StorageEvent('storage', {
                key: KEY,
                newValue: JSON.stringify({ count: 5, at: Date.now() }),
            }))
            await vi.advanceTimersByTimeAsync(0)
        })

        expect(result.current.count).toBe(5)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('publishes its own result for the other tabs to adopt', async () => {
        fetchMock.mockResolvedValue(ok(6))
        mount(0)

        await advance(BASE)

        const shared = JSON.parse(window.localStorage.getItem(KEY) as string)
        expect(shared.count).toBe(6)
        expect(typeof shared.at).toBe('number')
    })

    it('scopes the shared cache per account, so a shared browser cannot leak a badge', async () => {
        window.localStorage.setItem('unread:portal:c-1', JSON.stringify({ count: 42, at: Date.now() }))

        const { result } = mount(0)
        await advance(BASE)

        // The portal's value was never adopted; this tab asked for its own.
        expect(result.current.count).not.toBe(42)
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    /* ── Connectivity ──────────────────────────────────────────────────── */

    it('does not poll while offline, and resumes the moment it is back', async () => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, value: false, writable: true })
        mount()

        await advance(BASE * 3)
        expect(fetchMock).not.toHaveBeenCalled()

        await act(async () => {
            Object.defineProperty(navigator, 'onLine', { configurable: true, value: true, writable: true })
            window.dispatchEvent(new Event('online'))
            await vi.advanceTimersByTimeAsync(0)
        })

        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    /* ── Forced refreshes ──────────────────────────────────────────────── */

    it('🔴 swallows a burst of focus events within the guard window', async () => {
        mount()

        await act(async () => {
            window.dispatchEvent(new Event('focus'))
            window.dispatchEvent(new Event('focus'))
            window.dispatchEvent(new Event('focus'))
            await vi.advanceTimersByTimeAsync(0)
        })

        // Alt-tabbing five times must not be five requests.
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('refresh() polls now — that is what opening the bell does', async () => {
        const { result } = mount()

        await act(async () => {
            result.current.refresh()
            await vi.advanceTimersByTimeAsync(0)
        })

        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    /* ── set(): the free refresh every navigation gives us ─────────────── */

    it('set() applies a value and resets the back-off', async () => {
        fetchMock.mockResolvedValue(notModified())
        const { result } = mount(0)

        await advance(BASE)
        await advance(60_000)     // interval is now 120s
        expect(fetchMock).toHaveBeenCalledTimes(2)

        act(() => result.current.set(4))
        expect(result.current.count).toBe(4)

        // An Inertia navigation just handed us the truth → attentive again.
        await advance(BASE)
        expect(fetchMock).toHaveBeenCalledTimes(3)
    })

    it('set() accepts an updater and never goes below zero', () => {
        const { result } = mount(1)

        act(() => result.current.set((c) => c - 1))
        expect(result.current.count).toBe(0)

        act(() => result.current.set((c) => c - 1))
        expect(result.current.count).toBe(0)
    })

    /* ── Teardown ──────────────────────────────────────────────────────── */

    it('🔴 stops polling and aborts in flight on unmount', async () => {
        const { unmount } = mount()

        await advance(BASE)
        expect(fetchMock).toHaveBeenCalledTimes(1)

        unmount()

        await advance(BASE * 10)
        expect(fetchMock).toHaveBeenCalledTimes(1)

        // The abort signal was wired — a late response cannot setState on a
        // dead component, which is the classic act() warning this prevents.
        expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
    })

    it('survives a corrupt shared value rather than throwing', async () => {
        window.localStorage.setItem(KEY, 'not json at all')

        mount(0)
        await advance(BASE)

        // Degrades to a normal poll.
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })
})
