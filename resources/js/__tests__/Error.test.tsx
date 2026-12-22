import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import ErrorPage from '@/Pages/Error'

// Guest/standalone branch (no staff user) → the page renders without AppLayout,
// keeping the test focused on the alert panel itself.
vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
    usePage: vi.fn(() => ({ props: { auth: { user: null, client: null }, flash: {} }, url: '/x' })),
  }
})

describe('Pages/Error', () => {
  it('shows the 403 message and its status code', () => {
    render(<ErrorPage status={403} />)
    expect(screen.getByText('لا تملك صلاحية الوصول')).toBeInTheDocument()
    // The code appears as both the watermark and the chip.
    expect(screen.getAllByText('403').length).toBeGreaterThan(0)
  })

  it('maps 404 to a not-found message', () => {
    render(<ErrorPage status={404} />)
    expect(screen.getByText('الصفحة غير موجودة')).toBeInTheDocument()
  })

  it('offers a session-refresh action on 419 instead of a home link', () => {
    render(<ErrorPage status={419} />)
    expect(screen.getByText('انتهت صلاحية الجلسة')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: (n) => n.includes('تحديث الصفحة') })).toBeInTheDocument()
  })

  it('sends a guest home to the login page', () => {
    render(<ErrorPage status={403} />)
    const home = screen.getByRole('link', { name: (n) => n.includes('تسجيل الدخول') })
    expect(home).toHaveAttribute('href', '/login')
  })

  it('falls back to the 500 copy for an unknown status', () => {
    render(<ErrorPage status={418} />)
    expect(screen.getByText('حدث خطأ غير متوقع')).toBeInTheDocument()
  })
})
