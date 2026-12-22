import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ForgotPassword from '@/Pages/Auth/ForgotPassword'
import ResetPassword from '@/Pages/Auth/ResetPassword'
import PortalForgotPassword from '@/Pages/Portal/Auth/ForgotPassword'
import PortalResetPassword from '@/Pages/Portal/Auth/ResetPassword'
import type { SentForm } from '../support/statefulForm'

const sent = vi.hoisted((): SentForm => ({ calls: [] }))
const page = vi.hoisted(() => ({ flash: {} as { success?: string } }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    Head: () => null,
    usePage: () => ({ props: { flash: page.flash }, url: '/forgot-password' }),
    useForm: statefulUseForm(React, sent),
  }
})

beforeEach(() => { sent.calls = []; page.flash = {} })

describe('«نسيت كلمة المرور» — both areas', () => {
  it('staff ask the staff broker, and go back to the staff sign-in', () => {
    render(<ForgotPassword />)

    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), { target: { value: 'me@office.sa' } })
    fireEvent.click(screen.getByRole('button', { name: /أرسل رابط التعيين/ }))

    expect(sent.calls[0]).toMatchObject({ method: 'post', url: '/forgot-password', payload: { email: 'me@office.sa' } })
    expect(screen.getByRole('link', { name: 'العودة إلى تسجيل الدخول' })).toHaveAttribute('href', '/login')
  })

  it('clients ask the portal broker', () => {
    render(<PortalForgotPassword />)
    fireEvent.click(screen.getByRole('button', { name: /أرسل رابط التعيين/ }))

    expect(sent.calls[0].url).toBe('/portal/forgot-password')
    expect(screen.getByRole('link', { name: 'العودة إلى تسجيل الدخول' })).toHaveAttribute('href', '/portal/login')
  })

  it('prints the server’s one answer — the page has no toast', () => {
    page.flash = { success: 'إن كان هذا البريد مسجّلاً لدينا، فستصلك خلال دقائق رسالة.' }
    render(<ForgotPassword />)
    expect(screen.getByRole('status')).toHaveTextContent('إن كان هذا البريد مسجّلاً لدينا')
  })

  it('the reset form carries the link’s token and address to its own area', () => {
    render(<ResetPassword token="tok-1" email="me@office.sa" />)

    expect(screen.getByLabelText(/البريد الإلكتروني/)).toHaveValue('me@office.sa')
    fireEvent.change(screen.getByLabelText(/كلمة المرور الجديدة/), { target: { value: 'New-Pass-345' } })
    fireEvent.change(screen.getByLabelText(/تأكيد كلمة المرور/), { target: { value: 'New-Pass-345' } })
    fireEvent.click(screen.getByRole('button', { name: /حفظ كلمة المرور/ }))

    expect(sent.calls[0]).toMatchObject({
      method: 'post',
      url: '/reset-password',
      payload: { token: 'tok-1', email: 'me@office.sa', password: 'New-Pass-345', password_confirmation: 'New-Pass-345' },
    })
  })

  it('the portal reset posts to the portal', () => {
    render(<PortalResetPassword token="tok-2" email="c@co.sa" />)
    fireEvent.click(screen.getByRole('button', { name: /حفظ كلمة المرور/ }))
    expect(sent.calls[0]).toMatchObject({ url: '/portal/reset-password', payload: { token: 'tok-2' } })
  })
})
