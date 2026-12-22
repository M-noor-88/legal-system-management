import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalLayout from '@/Layouts/PortalLayout'

const { usePageMock } = vi.hoisted(() => ({ usePageMock: vi.fn() }))

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: usePageMock,
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

function page(features?: Record<string, boolean>) {
    usePageMock.mockReturnValue({
        props: {
            auth: { user: null, client: { id: 'c-uuid-1', name: 'شركة الفيصلية', email: 'a@f.sa' } },
            flash: {},
            unreadCount: 0,
            ...(features ? { features } : {}),
        },
        url: '/portal/dashboard',
    })
}

/** The three items the advisory module owns, and one that it does not. */
const ADVISORY_ITEMS = ['الطلبات القانونية', 'عقود الشركة', 'الالتزامات']

/**
 * ⭐ The portal has no permission system — PORTAL_NAV is a plain array rendered
 * for every client. So the shared `features` prop is the ONLY thing standing
 * between a client whose office never bought the advisory module and three nav
 * links that answer 404.
 */
describe('PortalLayout navigation', () => {
    it('hides the advisory items when the module is off', () => {
        page({ advisory: false })
        render(<PortalLayout title="الرئيسية"><div /></PortalLayout>)

        for (const label of ADVISORY_ITEMS) {
            expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument()
        }

        // «عقود الأتعاب» is the FIRM's own fee agreement and stays — the two
        // contract items are one careless filter away from being confused.
        expect(screen.getByRole('link', { name: 'عقود الأتعاب' })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'القضايا' })).toBeInTheDocument()
    })

    it('shows them when the module is on', () => {
        page({ advisory: true })
        render(<PortalLayout title="الرئيسية"><div /></PortalLayout>)

        for (const label of ADVISORY_ITEMS) {
            expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
        }
    })

    it('shows them when the server shares no features at all', () => {
        page()
        render(<PortalLayout title="الرئيسية"><div /></PortalLayout>)

        for (const label of ADVISORY_ITEMS) {
            expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
        }
    })
})
