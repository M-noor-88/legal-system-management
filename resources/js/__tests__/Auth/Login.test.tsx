import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import Login from '@/Pages/Auth/Login'

const { pageProps } = vi.hoisted(() => ({ pageProps: { flash: {} as { success?: string } } }))

// useForm mock — returns controlled state
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        useForm: () => ({
            data: { email: '', password: '', remember: false },
            setData: vi.fn(),
            post: vi.fn(),
            processing: false,
            errors: {},
        }),
        usePage: () => ({ props: pageProps, url: '/login' }),
    }
})

describe('Staff Login Page', () => {
    it('renders the Arabic login heading', () => {
        render(<Login />)
        expect(screen.getByText('نظام إدارة القضايا')).toBeInTheDocument()
    })

    it('renders email and password inputs', () => {
        render(<Login />)
        expect(screen.getByPlaceholderText('admin@example.sa')).toBeInTheDocument()
        expect(screen.getByPlaceholderText('••••••••')).toBeInTheDocument()
    })

    it('renders the submit button', () => {
        render(<Login />)
        expect(screen.getByRole('button', { name: /دخول/i })).toBeInTheDocument()
    })

    it('offers «نسيت كلمة المرور» on the staff reset form', () => {
        render(<Login />)
        expect(screen.getByRole('link', { name: 'نسيت كلمة المرور؟' })).toHaveAttribute('href', '/forgot-password')
    })

    it('prints the confirmation a reset flashes — the page has no toast', () => {
        pageProps.flash = { success: 'تم تعيين كلمة المرور الجديدة. ادخل بها الآن.' }
        render(<Login />)
        expect(screen.getByRole('status')).toHaveTextContent('تم تعيين كلمة المرور الجديدة')
        pageProps.flash = {}
    })

    it('shows portal link for clients', () => {
        render(<Login />)
        const link = screen.getByText('بوابة العملاء')
        expect(link).toBeInTheDocument()
    })
})
