import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { CaseStatusBadge } from '@/Components/domain/CaseStatusBadge'
import type { CaseStatus } from '@/types/enums'

describe('CaseStatusBadge', () => {
    const cases: { status: CaseStatus; label: string }[] = [
        { status: 'new',       label: 'جديدة' },
        { status: 'active',    label: 'نشطة' },
        { status: 'suspended', label: 'معلّقة' },
        { status: 'completed', label: 'مكتملة' },
        { status: 'closed',    label: 'مغلقة' },
    ]

    cases.forEach(({ status, label }) => {
        it(`renders "${label}" for status "${status}"`, () => {
            render(<CaseStatusBadge status={status} />)
            expect(screen.getByText(label)).toBeInTheDocument()
        })
    })

    it('renders "نشطة" badge with blue styling', () => {
        const { container } = render(<CaseStatusBadge status="active" />)
        const badge = container.querySelector('span')
        expect(badge?.className).toMatch(/blue/)
    })

    it('renders "مغلقة" badge with muted styling', () => {
        const { container } = render(<CaseStatusBadge status="closed" />)
        const badge = container.querySelector('span')
        expect(badge?.className).toMatch(/slate/)
    })

    it('renders "معلّقة" badge with amber styling', () => {
        const { container } = render(<CaseStatusBadge status="suspended" />)
        const badge = container.querySelector('span')
        expect(badge?.className).toMatch(/amber/)
    })
})
