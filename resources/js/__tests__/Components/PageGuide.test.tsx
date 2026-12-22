import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { usePage } from '@inertiajs/react'
import { PageGuide } from '@/Components/shared/PageGuide'

function setComponent(component: string) {
  vi.mocked(usePage).mockReturnValue({ component, props: {}, url: '/' } as unknown as ReturnType<typeof usePage>)
}

describe('PageGuide', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('shows the help button and opens the guide for a known page', () => {
    setComponent('Dashboard/Index')
    render(<PageGuide />)

    const btn = screen.getByRole('button', { name: 'دليل هذه الصفحة' })
    expect(btn).toBeInTheDocument()

    fireEvent.click(btn)
    expect(screen.getByRole('dialog', { name: 'لوحة التحكم' })).toBeInTheDocument()  // titled dialog
    expect(screen.getByText('بانتظار إجراء')).toBeInTheDocument()                    // a step title
  })

  it('closes the guide with Escape', async () => {
    setComponent('Dashboard/Index')
    render(<PageGuide />)

    fireEvent.click(screen.getByRole('button', { name: 'دليل هذه الصفحة' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    // The exit animation runs before the dialog leaves the DOM.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('renders as a header icon button in the header variant', () => {
    setComponent('Dashboard/Index')
    render(<PageGuide variant="header" />)

    const btn = screen.getByRole('button', { name: 'دليل هذه الصفحة' })
    expect(btn).not.toHaveTextContent('دليل الصفحة')   // icon-only, named by aria-label
    fireEvent.click(btn)
    expect(screen.getByRole('dialog', { name: 'لوحة التحكم' })).toBeInTheDocument()
  })

  it('renders nothing on a page without a guide', () => {
    setComponent('Some/UnknownPage')
    const { container } = render(<PageGuide />)
    expect(container).toBeEmptyDOMElement()
  })
})
