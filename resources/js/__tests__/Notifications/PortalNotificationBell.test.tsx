import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { router } from '@inertiajs/react'
import { PortalNotificationBell } from '@/Components/portal/PortalNotificationBell'
import type { AppNotification } from '@/types/models'

/**
 * The portal bell's first test file.
 *
 * It existed untested while the staff bell had ten tests — which is precisely
 * how the two drifted onto different state models with two copies of the same
 * polling loop. Now they share `useUnreadCount` and `useNotificationList`, and
 * this file pins the half that is genuinely different: the endpoints, and the
 * fact that a client's bell must never reach a staff route.
 */

const notification: AppNotification = {
    id:         'pn-1',
    type:       'App\\Notifications\\InvoiceIssuedNotification',
    data:       { type: 'invoice_issued', title: 'صدرت فاتورة جديدة', body: 'INV-0001-26', link: '/portal/invoices/inv-1' },
    read_at:    null,
    created_at: new Date().toISOString(),
}

let fetchMock: ReturnType<typeof vi.fn>

function stubFetch(list: AppNotification[] = [], count = 0) {
    fetchMock = vi.fn().mockImplementation((url: string) => {
        if (url === '/portal/notifications') {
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

function mount(props: Partial<React.ComponentProps<typeof PortalNotificationBell>> = {}) {
    return render(<PortalNotificationBell initialUnread={0} clientId="c-1" {...props} />)
}

describe('PortalNotificationBell', () => {
    it('renders the badge from the shared count', () => {
        mount({ initialUnread: 4 })
        expect(screen.getByText('4')).toBeInTheDocument()
    })

    it('requests nothing until it is opened', () => {
        mount({ initialUnread: 2 })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    /** 🔴 A client's bell must only ever touch /portal/* — never a staff route. */
    it('talks exclusively to the portal endpoints', async () => {
        stubFetch([notification], 1)
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('صدرت فاتورة جديدة')).toBeInTheDocument())

        const urls = fetchMock.mock.calls.map((c) => c[0] as string)
        expect(urls).toContain('/portal/notifications')
        expect(urls.every((u) => u.startsWith('/portal/'))).toBe(true)
    })

    it('shows the empty state when there is nothing', async () => {
        mount()
        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))

        await waitFor(() => expect(screen.getByText('لا توجد إشعارات')).toBeInTheDocument())
    })

    it('marks all read against the portal route', async () => {
        stubFetch([notification], 1)
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('قراءة الكل')).toBeInTheDocument())

        fireEvent.click(screen.getByText('قراءة الكل'))

        expect(screen.queryByText('1')).not.toBeInTheDocument()
        expect(router.post).toHaveBeenCalledWith(
            '/portal/notifications/read-all',
            {},
            expect.objectContaining({ preserveState: true }),
        )
    })

    it('marks one read and follows its link', async () => {
        stubFetch([notification], 1)
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('صدرت فاتورة جديدة')).toBeInTheDocument())

        fireEvent.click(screen.getByText('صدرت فاتورة جديدة'))

        expect(router.post).toHaveBeenCalledWith(
            '/portal/notifications/pn-1/read',
            {},
            expect.objectContaining({ preserveState: true }),
        )
        expect(router.visit).toHaveBeenCalledWith('/portal/invoices/inv-1')
    })

    it('maps a legacy staff case link to the portal case page', async () => {
        const caseId = '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f'
        stubFetch([{ ...notification, id: 'pn-2', data: { ...notification.data, title: 'تم إغلاق قضيتك', link: `/cases/${caseId}` } }], 1)
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('تم إغلاق قضيتك')).toBeInTheDocument())
        fireEvent.click(screen.getByText('تم إغلاق قضيتك'))

        expect(router.visit).toHaveBeenCalledWith(`/portal/cases/${caseId}`)
    })

    it('marks a staff-only link read but does not navigate to it', async () => {
        stubFetch([{ ...notification, id: 'pn-3', data: { ...notification.data, title: 'مهمة', link: '/tasks/abc' } }], 1)
        mount({ initialUnread: 1 })

        fireEvent.click(screen.getByRole('button', { name: 'الإشعارات' }))
        await waitFor(() => expect(screen.getByText('مهمة')).toBeInTheDocument())
        fireEvent.click(screen.getByText('مهمة'))

        expect(router.post).toHaveBeenCalledWith('/portal/notifications/pn-3/read', {}, expect.anything())
        expect(router.visit).not.toHaveBeenCalled()
    })

    it('adopts a fresh count arriving from a navigation', () => {
        const { rerender } = mount({ initialUnread: 1 })
        expect(screen.getByText('1')).toBeInTheDocument()

        rerender(<PortalNotificationBell initialUnread={5} clientId="c-1" />)
        expect(screen.getByText('5')).toBeInTheDocument()
    })
})
