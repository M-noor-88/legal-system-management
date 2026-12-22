import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import DocumentsIndex from '@/Pages/Documents/Index'

const documents = {
  data: [
    {
      id: 'd1', name: 'عقد الوكالة', file_type: 'pdf', file_size: 204800,
      is_client_upload: false, is_shared_with_client: true,
      created_at: '2026-06-10T10:00:00Z',
      uploader: { id: 'u1', name: 'سارة' },
      case: { id: 'c1', case_number: 'C-0001', subject: 'نزاع تجاري' },
      can_delete: true,
    },
  ],
  current_page: 1, last_page: 1, per_page: 15, total: 1, from: 1, to: 1,
  prev_page_url: null, next_page_url: null,
}

const folders = [
  {
    id: 'c1', case_number: 'C-0001', subject: 'نزاع تجاري', client_name: 'عبدالله الراشد',
    file_count: 2, total_size: 419840, shared_count: 1, last_upload: '2026-06-10T10:00:00Z',
  },
]

const activeCase = { id: 'c1', case_number: 'C-0001', subject: 'نزاع تجاري', client_name: 'عبدالله الراشد' }

const baseProps = {
  auth: { user: null },
  flash: {},
  documents,
  folders,
  activeCase: null,
  stats: { total: 1, total_size: 204800, shared: 1, client_uploads: 0 },
  types: ['pdf'],
  filters: {},
  can: { toggleShare: true },
} as unknown as React.ComponentProps<typeof DocumentsIndex>

describe('Documents/Index', () => {
  it('renders the library subtitle and summary stats', () => {
    render(<DocumentsIndex {...baseProps} />)
    expect(screen.getByText(/مكتبة مستندات المكتب/)).toBeInTheDocument()
    expect(screen.getByText('إجمالي المستندات')).toBeInTheDocument()
    expect(screen.getByText('مشترك مع العملاء')).toBeInTheDocument()
  })

  it('groups documents into case folders on the landing view', () => {
    render(<DocumentsIndex {...baseProps} />)
    // The case is shown as a folder tile, not a flat document row.
    expect(screen.getByText('القضايا')).toBeInTheDocument()
    expect(screen.getByText('C-0001')).toBeInTheDocument()
    expect(screen.getByText('نزاع تجاري')).toBeInTheDocument()
    // No document row until we drill in.
    expect(screen.queryByText('عقد الوكالة')).toBeNull()
  })

  it('lists a case documents with a download link once drilled in', () => {
    render(<DocumentsIndex {...baseProps} activeCase={activeCase} filters={{ case_id: 'c1' }} />)
    expect(screen.getByText('عقد الوكالة')).toBeInTheDocument()
    expect(document.querySelector('a[href="/documents/d1/download"]')).not.toBeNull()
  })

  it('renders an empty state when there are no folders', () => {
    render(<DocumentsIndex {...baseProps} folders={[]} />)
    expect(screen.getByText('لا توجد مستندات')).toBeInTheDocument()
  })
})
