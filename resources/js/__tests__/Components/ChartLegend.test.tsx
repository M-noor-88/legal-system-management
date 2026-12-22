import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { ChartLegend } from '@/Components/charts/Charts'

describe('ChartLegend', () => {
  it('keeps a count and its share apart', () => {
    // Set side by side inside Arabic text, «3» and «25%» merged into «325%».
    render(<ChartLegend data={[{ label: 'عمالية', value: 3 }, { label: 'تجارية', value: 9 }]} />)

    const run = screen.getByText((_, el) => el?.getAttribute('dir') === 'ltr' && el.textContent === '3 · 25%')
    expect(run).toBeInTheDocument()
    expect(screen.getByText((_, el) => el?.getAttribute('dir') === 'ltr' && el.textContent === '9 · 75%')).toBeInTheDocument()
  })
})
