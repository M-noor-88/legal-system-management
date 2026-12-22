import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { Combobox, type ComboOption } from '@/Components/form/Combobox'
import { searchOptions } from '@/lib/options'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Combobox — server search mode (R0, PERF-02)', () => {
  it('asks the server once per pause in typing and shows what it returns', async () => {
    vi.useFakeTimers()
    const search = vi.fn(async (q: string): Promise<ComboOption[]> => [{ value: 'c1', label: `نتيجة ${q}` }])
    render(<Combobox id="c" search={search} onPick={() => {}} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'ر' } })
    fireEvent.change(input, { target: { value: 'روا' } })

    await act(async () => { await vi.advanceTimersByTimeAsync(300) })

    // Debounced: the intermediate keystroke never reached the server.
    expect(search).toHaveBeenCalledTimes(1)
    expect(search.mock.calls[0][0]).toBe('روا')
    expect(screen.getByRole('option', { name: /نتيجة روا/ })).toBeInTheDocument()
  })

  it('aborts the older request when a newer query is typed', async () => {
    vi.useFakeTimers()
    const signals: AbortSignal[] = []
    const search = vi.fn((_q: string, signal: AbortSignal) => { signals.push(signal); return new Promise<ComboOption[]>(() => {}) })
    render(<Combobox id="c" search={search} onPick={() => {}} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    await act(async () => { await vi.advanceTimersByTimeAsync(300) })
    fireEvent.change(input, { target: { value: 'س' } })

    expect(signals[0].aborted).toBe(true)
  })

  it('says it is searching while the server has not answered', async () => {
    vi.useFakeTimers()
    render(<Combobox id="c" search={() => new Promise<ComboOption[]>(() => {})} onPick={() => {}} />)

    fireEvent.focus(screen.getByRole('combobox'))
    await act(async () => { await vi.advanceTimersByTimeAsync(300) })

    expect(screen.getByRole('status')).toHaveTextContent('جارٍ البحث')
  })

  it('still filters a given list locally when no search is passed', () => {
    render(<Combobox id="c" options={[{ value: 'a', label: 'أحمد' }, { value: 'b', label: 'سارة' }]} onPick={() => {}} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: 'سار' } })

    expect(screen.getAllByRole('option')).toHaveLength(1)
  })
})

describe('searchOptions', () => {
  it('calls GET /options/{type} with the query and maps the payload', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: [{ value: 'x', label: 'C-0001 — نزاع', sub: null }] }), { status: 200 }),
    )

    const rows = await searchOptions('cases', { open: true })('C-0', new AbortController().signal)

    expect(fetchMock.mock.calls[0][0]).toBe('/options/cases?q=C-0&open=1')
    expect(rows).toEqual([{ value: 'x', label: 'C-0001 — نزاع', sub: undefined }])
  })

  it('throws on a refused request so the picker shows nothing rather than stale rows', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 403 }))

    await expect(searchOptions('clients')('', new AbortController().signal)).rejects.toThrow()
  })
})
