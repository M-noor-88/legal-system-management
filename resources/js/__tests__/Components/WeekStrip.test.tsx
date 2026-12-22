import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { WeekNav, WeekStrip } from '@/Components/calendar/WeekStrip'

const days = ['2026-10-11', '2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17'].map((date, i) => ({
  date,
  hearings: i === 3 ? 2 : 0,
  tasks: i === 2 ? 1 : 0,
  lateHearings: i === 3,
}))

/**
 * The week strip the dashboard and the hearings schedule share — extracted
 * from DocketCard so the week reads the same in both places.
 */
describe('WeekStrip — the shared court week', () => {
  it('lays out Sunday to Saturday, marks today and the chosen day, and names each day', () => {
    const onSelect = vi.fn()
    render(<WeekStrip days={days} today="2026-10-13" selected="2026-10-14" onSelect={onSelect} />)

    const strip = screen.getByRole('group', { name: 'أيام الأسبوع' })
    const buttons = within(strip).getAllByRole('button')
    expect(buttons).toHaveLength(7)
    expect(buttons[2]).toHaveTextContent('اليوم')
    expect(buttons[0]).toHaveTextContent('الأحد')
    expect(buttons[3]).toHaveAttribute('aria-pressed', 'true')
    expect(buttons[3]).toHaveAccessibleName('الأربعاء 14 أكتوبر 2026 — جلسات 2، مهام 0')
    expect(buttons[5].className).toContain('weekend-hatch')

    fireEvent.click(buttons[4])
    expect(onSelect).toHaveBeenCalledWith('2026-10-15')
  })

  it('leaves the tasks out of the name where the strip shows none', () => {
    render(<WeekStrip days={days.map(({ tasks: _t, ...d }) => d)} today="2026-10-13" selected="2026-10-13" onSelect={() => {}} />)
    expect(screen.getAllByRole('button')[3]).toHaveAccessibleName('الأربعاء 14 أكتوبر 2026 — جلسات 2')
  })

  it('pages weeks, and offers «هذا الأسبوع» only away from it', () => {
    const onPrev = vi.fn()
    const onThisWeek = vi.fn()
    const { rerender } = render(<WeekNav start="2026-10-18" end="2026-10-24" onPrev={onPrev} onNext={() => {}} onThisWeek={onThisWeek} />)
    expect(screen.getByText('18 – 24 أكتوبر 2026')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'الأسبوع السابق' }))
    fireEvent.click(screen.getByRole('button', { name: 'هذا الأسبوع' }))
    expect(onPrev).toHaveBeenCalled()
    expect(onThisWeek).toHaveBeenCalled()

    rerender(<WeekNav start="2026-10-11" end="2026-10-17" onPrev={onPrev} onNext={() => {}} onThisWeek={null} />)
    expect(screen.queryByRole('button', { name: 'هذا الأسبوع' })).not.toBeInTheDocument()
  })
})
