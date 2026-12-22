import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { router } from '@inertiajs/react'
import { NotificationBell } from '@/Components/shared/NotificationBell'
import type { AppNotification } from '@/types/models'

/**
 * The staff bell.
 *
 * Rewritten with the polling rework. Two things it now asserts that the previous
 * version could not, because both were bugs at the time:
 *
 *  - the badge comes from the SERVER's count, not from counting the rows in the
 *    dropdown (a user with 25 unread used to see "10", the length of the shared
 *    prop, until the first poll corrected it);
 *  - the list is fetched when the panel opens, so it can never disagree with the
 *    badge — it used to arrive once as a prop and never refresh again.
 */

const unreadNotification: AppNotification = {
    id:         'notif-1',
    type:       'App\\Notifications\\CaseAssignedNotification',
    data:       { type: 'case_assigned', title: 'تم تعيينك على قضية جديدة', body: 'القضية C-0001', link: '/cases/uuid-1' },
    read_at:    null,
    created_at: new Date().toISOString(),
}

const readNotification: AppNotification = {
    id:         'notif-2',
    type:       'App\\Notifications\\CaseAssignedNotification',
    data:       { type: 'case_assigned', title: 'إشعار قديم', body: 'تفاصيل' },
    read_at:    new Date().toISOString(),
    created_at: new Date().toISOString(),
}

let fetchMock: ReturnType<typeof vi.fn>

/** Route each endpoint to its own payload — the bell now talks to two. */
function stubFetch(list: AppNotification[] = [], count = 0) {
    fetchMock = vi.fn().mockImplementation((url: string) => {
        if (url === '/notifications') {
            return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(list) })
        }
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ count }) })
    })
    vi.stubGlobal('fetch', fetchMock)
}

beforeEach(() => {
    window.localStorage.clear()
    vi.mocked(router.post).mockClear()
    vi.mocked(router.visit).mockClear()
    stubFetch()
})

afterEach(() => {
    vi.unstubAllGlobals()
})

function mount(props: Partial<React.ComponentProps<typeof NotificationBell>> = {}) {
    return render(<NotificationBell initialUnread={0} userId="u-1" {...props} />)
}

describe('NotificationBell', () => {
    it('renders the bell button', () => {
        mount()
        expect(screen.getByRole('button', { name: 'الإشعارات' })).toBeInTheDocument()
    })

    /** 🔴 The badge is the server's number, not the dropdown's length. */
    it('shows the server-provided count, even when it exceeds the rows it could list', () => {
        mount({ initialUnread: 25 })
        expect(screen.getByText('25')).toBeInTheDocument()
    })

    it('shows no badge at zero', () => {
        mount({ initialUnread: 0 })
        expect(screen.queryByText('0')).not.toBeInTheDocument()
    })

    it('caps the badge at 99+', () => {
        mount({ initialUnread: 150 })
        expect(screen.getByText('99+')).toBeInTheDocument()
    })

    it('does not request anything before the bell is opened', () => {
        mount({ initialUnread: 3 })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    /* ── Opening the panel ─────────────────────────────────────────────── */

    it('🔴 fetches the list from the server when opened', async () => {
        stubFetch([unreadNotification])
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))

        await waitFor(() => {
            expect(screen.getByText('تم تعيينك على قضية جديدة')).toBeInTheDocument()
        })
        expect(fetchMock).toHaveBeenCalledWith('/notifications', expect.anything())
    })

    it('shows the empty state when the server returns nothing', async () => {
        stubFetch([])
        mount()

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))

        await waitFor(() => {
            expect(screen.getByText('لا توجد إشعارات')).toBeInTheDocument()
        })
    })

    it('offers a retry rather than a false empty state when the fetch fails', async () => {
        fetchMock = vi.fn().mockImplementation((url: string) => {
            if (url === '/notifications') return Promise.resolve({ ok: false, status: 500 })
            return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ count: 0 }) })
        })
        vi.stubGlobal('fetch', fetchMock)

        mount()
        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))

        await waitFor(() => {
            expect(screen.getByText('تعذّر تحميل الإشعارات')).toBeInTheDocument()
        })
        expect(screen.getByRole('button', { name: /إعادة المحاولة/ })).toBeInTheDocument()
    })

    it('renders body and title of each row', async () => {
        stubFetch([unreadNotification, readNotification])
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))

        await waitFor(() => expect(screen.getByText('القضية C-0001')).toBeInTheDocument())
        expect(screen.getByText('إشعار قديم')).toBeInTheDocument()
    })

    /* ── Actions ───────────────────────────────────────────────────────── */

    it('offers «قراءة الكل» only when something is unread', async () => {
        stubFetch([unreadNotification])
        const { rerender } = mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('قراءة الكل')).toBeInTheDocument())

        rerender(<NotificationBell initialUnread={0} userId="u-1" />)
        expect(screen.queryByText('قراءة الكل')).not.toBeInTheDocument()
    })

    it('marks all read optimistically and tells the server', async () => {
        stubFetch([unreadNotification])
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('قراءة الكل')).toBeInTheDocument())

        fireEvent.click(screen.getByText('قراءة الكل'))

        // Badge clears without waiting for the round trip.
        expect(screen.queryByText('1')).not.toBeInTheDocument()
        expect(router.post).toHaveBeenCalledWith(
            '/notifications/read-all',
            {},
            expect.objectContaining({ preserveState: true }),
        )
    })

    it('marks one read and follows its link', async () => {
        stubFetch([unreadNotification])
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('تم تعيينك على قضية جديدة')).toBeInTheDocument())

        fireEvent.click(screen.getByText('تم تعيينك على قضية جديدة'))

        expect(router.post).toHaveBeenCalledWith(
            '/notifications/notif-1/read',
            {},
            expect.objectContaining({ preserveState: true }),
        )
        expect(router.visit).toHaveBeenCalledWith('/cases/uuid-1')
    })

    it('does not re-mark an already-read notification', async () => {
        stubFetch([readNotification])
        mount()

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('إشعار قديم')).toBeInTheDocument())

        fireEvent.click(screen.getByText('إشعار قديم'))

        expect(router.post).not.toHaveBeenCalled()
    })

    /** Every Inertia navigation re-shares the count — that is why active users barely poll. */
    it('adopts a fresh count arriving from a navigation', () => {
        const { rerender } = mount({ initialUnread: 2 })
        expect(screen.getByText('2')).toBeInTheDocument()

        rerender(<NotificationBell initialUnread={7} userId="u-1" />)
        expect(screen.getByText('7')).toBeInTheDocument()
    })
})
