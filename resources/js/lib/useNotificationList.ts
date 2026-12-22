import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppNotification } from '@/types/models'

/**
 * The bell dropdown's contents, loaded when it opens rather than shipped with
 * every page.
 *
 * The list used to arrive as an Inertia shared prop — ten rows on every single
 * response, for a panel opened a handful of times a day. Moving it here removed
 * a query from every page load and, less obviously, fixed two bugs the prop
 * shape had caused:
 *
 *  - the staff badge was recomputed on the client from those ten rows, so a user
 *    with 25 unread saw "10" until the first poll corrected it;
 *  - the staff bell read the prop in a `useEffect` with empty deps and Inertia
 *    keeps the layout mounted, so the list never refreshed after first paint.
 *
 * Fetching on open makes both impossible: the panel always shows what the server
 * says, at the moment it is asked.
 */

/** Re-opening the bell within this window reuses what we already have. */
const CACHE_TTL_MS = 20_000

export interface UseNotificationList {
    items: AppNotification[]
    loading: boolean
    /** Whether the last attempt failed — the panel says so rather than showing a lie. */
    failed: boolean
    /** Load if the cache is cold. Pass `force` to bypass the TTL. */
    load: (force?: boolean) => void
    /** Local mutation, for optimistic mark-as-read. */
    setItems: (updater: (prev: AppNotification[]) => AppNotification[]) => void
}

export function useNotificationList(endpoint: string): UseNotificationList {
    const [items, setItemsState] = useState<AppNotification[]>([])
    const [loading, setLoading] = useState(false)
    const [failed, setFailed] = useState(false)

    const fetchedAtRef = useRef(0)
    const abortRef = useRef<AbortController | null>(null)
    const aliveRef = useRef(true)

    useEffect(() => {
        aliveRef.current = true

        return () => {
            aliveRef.current = false
            abortRef.current?.abort()
        }
    }, [])

    const load = useCallback((force = false) => {
        if (!force && Date.now() - fetchedAtRef.current < CACHE_TTL_MS) return

        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller

        setLoading(true)
        setFailed(false)

        void (async () => {
            try {
                const res = await fetch(endpoint, {
                    headers: { 'X-Requested-With': 'XMLHttpRequest' },
                    signal: controller.signal,
                })

                if (!aliveRef.current) return

                if (!res.ok) {
                    setFailed(true)
                    return
                }

                const data = (await res.json()) as AppNotification[]

                if (!aliveRef.current) return

                if (Array.isArray(data)) {
                    setItemsState(data)
                    // Stamped only on success, so a failure retries on next open
                    // instead of serving an empty panel for the whole TTL.
                    fetchedAtRef.current = Date.now()
                }
            } catch (e) {
                if (aliveRef.current && (e as Error)?.name !== 'AbortError') setFailed(true)
            } finally {
                if (aliveRef.current) setLoading(false)
            }
        })()
    }, [endpoint])

    const setItems = useCallback((updater: (prev: AppNotification[]) => AppNotification[]) => {
        setItemsState(updater)
    }, [])

    return { items, loading, failed, load, setItems }
}
