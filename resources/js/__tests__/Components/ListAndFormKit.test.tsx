import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { SearchInput } from '@/Components/list/ListToolbar'
import { QuickChips } from '@/Components/list/QuickChips'
import { LensTabs } from '@/Components/list/LensTabs'
import { AppliedBar } from '@/Components/list/AppliedBar'
import { Segmented } from '@/Components/form/Segmented'
import { ChoiceCards } from '@/Components/form/ChoiceCards'
import { Switch } from '@/Components/form/Switch'
import { Field, inputClass } from '@/Components/form/Field'
import { Combobox } from '@/Components/form/Combobox'
import { Dialog } from '@/Components/ui/Dialog'

describe('list kit', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('SearchInput sends once, 300ms after the last keystroke', () => {
    const onSearch = vi.fn()
    render(<SearchInput value={null} onSearch={onSearch} label="البحث في العملاء" />)
    const box = screen.getByRole('searchbox', { name: 'البحث في العملاء' })

    fireEvent.change(box, { target: { value: 'رو' } })
    act(() => { vi.advanceTimersByTime(200) })
    fireEvent.change(box, { target: { value: 'رواسي' } })
    act(() => { vi.advanceTimersByTime(299) })
    expect(onSearch).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(1) })
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith('رواسي')
  })

  it('SearchInput follows the server when filters are cleared elsewhere', () => {
    const onSearch = vi.fn()
    const { rerender } = render(<SearchInput value="رواسي" onSearch={onSearch} label="بحث" />)
    rerender(<SearchInput value={null} onSearch={onSearch} label="بحث" />)
    expect(screen.getByRole('searchbox')).toHaveValue('')
    act(() => { vi.advanceTimersByTime(400) })
    // Following the server is not a new search.
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('QuickChips is one-at-a-time: pressing the active chip clears it', () => {
    const onToggle = vi.fn()
    const chips = [
      { key: 'active', label: 'لهم قضايا نشطة', count: 6, dot: 'bg-navy-700' },
      { key: 'soon', label: 'جلسة خلال 7 أيام', count: 3, dot: 'bg-gold-500' },
    ]
    render(<QuickChips chips={chips} active="soon" onToggle={onToggle} />)

    const soon = screen.getByRole('button', { name: /جلسة خلال 7 أيام/ })
    expect(soon).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(soon)
    expect(onToggle).toHaveBeenLastCalledWith(null)
    fireEvent.click(screen.getByRole('button', { name: /لهم قضايا نشطة/ }))
    expect(onToggle).toHaveBeenLastCalledWith('active')
  })

  it('LensTabs moves with the arrow keys, Left being «next» in RTL', () => {
    const onSelect = vi.fn()
    render(<LensTabs label="نوع العميل" active="all" onSelect={onSelect} tabs={[
      { key: 'all', label: 'الكل', count: 10 }, { key: 'company', label: 'الشركات', count: 5 },
    ]} />)
    fireEvent.keyDown(screen.getByRole('tab', { name: /الكل/ }), { key: 'ArrowLeft' })
    expect(onSelect).toHaveBeenCalledWith('company')
  })

  it('AppliedBar names the range with the right noun form', () => {
    const unit = { one: 'عميل واحد', two: 'عميلين', few: 'عملاء', many: 'عميلاً' }
    const { rerender } = render(<AppliedBar chips={[]} onClearAll={() => {}} range={{ from: 1, to: 10, total: 10 }} unit={unit} />)
    expect(screen.getByText('لا عوامل تصفية مطبّقة')).toBeInTheDocument()
    expect(screen.getByText(/عملاء/)).toBeInTheDocument()
    rerender(<AppliedBar chips={[]} onClearAll={() => {}} range={{ from: 1, to: 25, total: 40 }} unit={unit} />)
    expect(screen.getByText(/عميلاً/)).toBeInTheDocument()
  })
})

describe('form kit', () => {
  it('Field ties its label, hint and error to the control', () => {
    render(<Field id="c-vat" label="الرقم الضريبي" required hint="15 رقماً" error="الرقم الضريبي 15 رقماً">
      {(a) => <input {...a} className={inputClass(true)} />}
    </Field>)
    const input = screen.getByLabelText(/الرقم الضريبي/)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input.getAttribute('aria-describedby')).toBe('c-vat-error c-vat-hint')
  })

  it('Segmented is a radiogroup with one tab stop and arrow selection', () => {
    function Harness() {
      const [v, setV] = useState<'active' | 'inactive' | 'suspended'>('active')
      return <Segmented label="حالة العميل" value={v} onChange={setV} options={[
        { value: 'active', label: 'نشط' }, { value: 'inactive', label: 'غير نشط' }, { value: 'suspended', label: 'موقوف' },
      ]} />
    }
    render(<Harness />)
    const radios = screen.getAllByRole('radio')
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1])
    fireEvent.keyDown(radios[0], { key: 'ArrowLeft' })
    expect(screen.getByRole('radio', { name: 'غير نشط' })).toHaveAttribute('aria-checked', 'true')
  })

  it('ChoiceCards reports the picked card', () => {
    const onChange = vi.fn()
    render(<ChoiceCards label="نوع العميل" value="company" onChange={onChange} choices={[
      { value: 'individual', title: 'فرد', icon: <span /> }, { value: 'company', title: 'شركة أو منشأة', icon: <span /> },
    ]} />)
    expect(screen.getByRole('radio', { name: /شركة أو منشأة/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: /فرد/ }))
    expect(onChange).toHaveBeenCalledWith('individual')
  })

  it('Switch is a switch that flips', () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onChange={onChange} label="تفعيل بوابة العميل" />)
    const sw = screen.getByRole('switch', { name: 'تفعيل بوابة العميل' })
    expect(sw).toHaveAttribute('aria-checked', 'false')
    expect(sw).toHaveAttribute('dir', 'ltr')
    fireEvent.click(sw)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('Combobox filters Arabic-insensitively and picks with the keyboard', () => {
    const onPick = vi.fn()
    render(<Combobox id="cl-pick" onPick={onPick} options={[
      { value: '1', label: 'شركة رواسي الخليج', group: 'الشركات' },
      { value: '2', label: 'مؤسسة البيان', group: 'الشركات' },
      { value: '3', label: 'أمل العنزي', group: 'الأفراد' },
    ]} />)
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'امل' } }) // no hamza — still finds «أمل»
    expect(screen.getAllByRole('option')).toHaveLength(1)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledWith('3')
  })

  it('Dialog opens natively, names itself, and closes on Esc', () => {
    const onClose = vi.fn()
    render(<Dialog open onClose={onClose} title="إغلاق القضية" description="تُغلق القضية ويُبلَّغ العميل.">نص</Dialog>)
    const dialog = screen.getByRole('dialog', { name: 'إغلاق القضية' })
    expect(dialog).toHaveAttribute('open')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(onClose).toHaveBeenCalled()
  })
})
