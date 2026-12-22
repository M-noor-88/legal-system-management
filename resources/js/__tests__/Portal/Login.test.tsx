import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import PortalLogin from '@/Pages/Portal/Login'

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  return {
    ...actual,
    Head: () => null,
    useForm: vi.fn(() => ({
      data: { email: '', password: '', remember: false },
      setData: vi.fn(),
      post: postMock,
      processing: false,
      errors: {},
    })),
    usePage: () => ({ props: { flash: {} }, url: '/portal/login' }),
  }
})

describe('Portal/Login', () => {
  it('renders the portal login form', () => {
    render(<PortalLogin />)
    expect(screen.getByText('بوابة العملاء')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: (n) => n.includes('تسجيل الدخول') })).toBeInTheDocument()
  })

  it('offers «نسيت كلمة المرور» on the portal reset form', () => {
    render(<PortalLogin />)
    expect(screen.getByRole('link', { name: 'نسيت كلمة المرور؟' })).toHaveAttribute('href', '/portal/forgot-password')
  })

  it('submits to the portal login endpoint', () => {
    const { container } = render(<PortalLogin />)
    fireEvent.submit(container.querySelector('form')!)
    expect(postMock).toHaveBeenCalledWith('/portal/login')
  })
})
