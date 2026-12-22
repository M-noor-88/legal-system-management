import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@inertiajs/react'
import { CaseDocumentsTab, extensionOf, fileProblem, nameFromFile } from '@/Components/cases/CaseDocumentsTab'
import type { CaseDocumentRow } from '@/types/cases'
import type { SentForm } from '../support/statefulForm'

const sent = vi.hoisted(() => ({ calls: [] as SentForm['calls'] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  const { statefulUseForm } = await import('../support/statefulForm')
  return {
    ...actual,
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: statefulUseForm(React, sent),
  }
})

beforeEach(() => {
  sent.calls = []
  vi.mocked(router.patch).mockReset()
  vi.mocked(router.delete).mockClear()
})

const contract: CaseDocumentRow = {
  id: 'doc-1', name: 'عقد الوكالة', type: 'pdf', size: 512000, shared: false, clientUpload: false,
  uploader: 'المحامي أحمد', date: '2026-05-16', can: { delete: true },
}
const fromClient: CaseDocumentRow = { ...contract, id: 'doc-2', name: 'صورة الهوية', type: 'jpg', uploader: null, clientUpload: true, shared: true, can: { delete: false } }

function tab(over: Partial<React.ComponentProps<typeof CaseDocumentsTab>> = {}) {
  return render(<CaseDocumentsTab caseId="k1" documents={[contract, fromClient]} canUpload canShare {...over} />)
}

describe('Cases/Show — the documents tab', () => {
  it('lists each document with its type badge, uploader and Gregorian date — and no file path', () => {
    tab()
    const row = screen.getByText('عقد الوكالة').closest('tr') as HTMLElement
    expect(within(row).getAllByText('pdf').length).toBeGreaterThanOrEqual(1)
    expect(within(row).getByText('المحامي أحمد')).toBeInTheDocument()
    expect(within(row).getByText('16 مايو 2026')).toBeInTheDocument()
    expect(within(screen.getByText('صورة الهوية').closest('tr') as HTMLElement).getByText('العميل')).toBeInTheDocument()
    // A badge, not an emoji.
    expect(document.body.textContent).not.toMatch(/[\u{1F4C4}\u{1F4DD}\u{1F4CE}]/u)
  })

  it('downloads through the server route, never a storage path', () => {
    tab()
    expect(document.querySelector('a[href="/documents/doc-1/download"]')).toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('documents/k1/')
  })

  it('deletes only what the viewer may, after asking', async () => {
    tab()
    expect(screen.queryByRole('button', { name: 'حذف صورة الهوية' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'حذف عقد الوكالة' }))
    expect(router.delete).not.toHaveBeenCalled()
    fireEvent.click(await screen.findByRole('button', { name: 'حذف المستند' }))
    await waitFor(() => expect(router.delete).toHaveBeenCalledWith('/documents/doc-1', expect.anything()))
  })

  it('shares with a switch that is disabled while saving and announces the result (LIT-08)', () => {
    let options: { onStart?: () => void; onFinish?: () => void; onSuccess?: () => void } = {}
    vi.mocked(router.patch).mockImplementation((_url, _data, opts) => { options = opts as typeof options; options.onStart?.() })
    tab()

    const toggle = screen.getByRole('switch', { name: 'مشاركة عقد الوكالة مع العميل' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(toggle)

    expect(router.patch).toHaveBeenCalledWith('/documents/doc-1/toggle-share', {}, expect.anything())
    // A second click cannot undo the first while it is in flight.
    expect(toggle).toBeDisabled()

    act(() => { options.onSuccess?.(); options.onFinish?.() })
    expect(screen.getByText('شوركت «عقد الوكالة» مع العميل')).toBeInTheDocument()
    expect(toggle).not.toBeDisabled()
  })

  it('shows sharing read-only to a viewer who may not change it', () => {
    tab({ canShare: false })
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.getByText('غير مشارَك')).toBeInTheDocument()
    expect(screen.getByText('مشارَك')).toBeInTheDocument()
  })

  it('names an upload from its file, without the extension, and sends it as form data', () => {
    tab()
    const input = screen.getByLabelText('اختيار ملف للرفع')
    fireEvent.change(input, { target: { files: [new File(['x'], 'عقد الوكالة.pdf', { type: 'application/pdf' })] } })

    expect(screen.getByLabelText('اسم المستند')).toHaveValue('عقد الوكالة')
    fireEvent.click(screen.getByRole('button', { name: /رفع المستند/ }))
    expect(sent.calls[0]).toMatchObject({ method: 'post', url: '/cases/k1/documents', options: { forceFormData: true } })
  })

  it('refuses a file the server would refuse, before sending it', () => {
    tab()
    fireEvent.change(screen.getByLabelText('اختيار ملف للرفع'), { target: { files: [new File(['x'], 'برنامج.exe')] } })
    expect(screen.getByRole('alert')).toHaveTextContent('نوع الملف غير مقبول')
    expect(screen.queryByLabelText('اسم المستند')).not.toBeInTheDocument()
  })

  it('offers no upload without the permission, and an empty state that says what goes here', () => {
    tab({ canUpload: false, documents: [] })
    expect(screen.queryByText(/اختر من جهازك/)).not.toBeInTheDocument()
    expect(screen.getByText('لا مستندات مرفقة')).toBeInTheDocument()
  })
})

describe('document helpers', () => {
  it('strips the extension the download will add back', () => {
    expect(nameFromFile('عقد.pdf')).toBe('عقد')
    expect(nameFromFile('صحيفة.الدعوى.docx')).toBe('صحيفة.الدعوى')
    expect(nameFromFile('بلا امتداد')).toBe('بلا امتداد')
    expect(extensionOf('صورة.JPG')).toBe('jpg')
  })

  it('mirrors the server: the accepted types and the 20MB ceiling', () => {
    expect(fileProblem(new File(['x'], 'a.pdf'))).toBeNull()
    expect(fileProblem(new File(['x'], 'a.doc'))).toMatch('نوع الملف')
    const big = new File(['x'], 'كبير.pdf')
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
    expect(fileProblem(big)).toMatch('20 ميجابايت')
  })
})
