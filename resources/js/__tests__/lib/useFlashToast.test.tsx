import { render } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'

const { usePageMock, notifySuccess, notifyError } = vi.hoisted(() => ({
  usePageMock:   vi.fn(),
  notifySuccess: vi.fn(),
  notifyError:   vi.fn(),
}))

vi.mock('@inertiajs/react', () => ({ usePage: usePageMock }))
vi.mock('@/lib/notify', () => ({ notify: { success: notifySuccess, error: notifyError } }))

import { useFlashToast } from '@/lib/useFlashToast'

function Probe() {
  useFlashToast()
  return null
}

describe('useFlashToast', () => {
  beforeEach(() => {
    notifySuccess.mockClear()
    notifyError.mockClear()
  })

  it('shows a success toast when flash.success is present', () => {
    usePageMock.mockReturnValue({ props: { flash: { success: 'تم الحفظ بنجاح' } } })
    render(<Probe />)
    expect(notifySuccess).toHaveBeenCalledWith('تم الحفظ بنجاح')
    expect(notifyError).not.toHaveBeenCalled()
  })

  it('shows an error toast when flash.error is present', () => {
    usePageMock.mockReturnValue({ props: { flash: { error: 'حدث خطأ' } } })
    render(<Probe />)
    expect(notifyError).toHaveBeenCalledWith('حدث خطأ')
    expect(notifySuccess).not.toHaveBeenCalled()
  })

  it('does nothing when there is no flash message', () => {
    usePageMock.mockReturnValue({ props: { flash: {} } })
    render(<Probe />)
    expect(notifySuccess).not.toHaveBeenCalled()
    expect(notifyError).not.toHaveBeenCalled()
  })
})
