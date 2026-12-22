import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Gavel } from 'lucide-react'
import { docketLine, PartiesLine, PartyChips } from '@/Components/record/PartiesLine'
import { AttentionList } from '@/Components/record/AttentionList'
import { Masthead } from '@/Components/record/Masthead'
import { DateLeaf } from '@/Components/record/DateLeaf'
import { StatusStrip } from '@/Components/record/StatusStrip'
import { Timeline } from '@/Components/record/Timeline'

describe('docketLine — how a court roll names a case', () => {
  const parties = [
    { name: 'فيصل الراشد', role: 'plaintiff' },        // our own signatory, on our side
    { name: 'أمانة منطقة الرياض', role: 'defendant' },
    { name: 'مكتب الخبرة', role: 'expert' },
  ]

  it('puts our plaintiff client first and the defendant second', () => {
    const line = docketLine('رواسي الخليج', 'plaintiff', parties)
    expect(line.left).toEqual({ name: 'رواسي الخليج', ours: true })
    expect(line.right).toEqual({ name: 'أمانة منطقة الرياض', ours: false })
  })

  it('never counts a party on our own side as «more»', () => {
    expect(docketLine('رواسي الخليج', 'plaintiff', parties).more).toEqual([{ name: 'مكتب الخبرة', role: 'expert' }])
  })

  it('keeps the plaintiff first when our client is the defendant', () => {
    const line = docketLine('السنابل الطبية', 'defendant', [{ name: 'هيفاء الزهراني', role: 'plaintiff' }])
    expect(line.left).toEqual({ name: 'هيفاء الزهراني', ours: false })
    expect(line.right).toEqual({ name: 'السنابل الطبية', ours: true })
    expect(line.more).toEqual([])
  })

  it('renders «ضد» and names the one extra party by its role', () => {
    render(<PartiesLine ours="رواسي الخليج" clientRole="plaintiff" parties={parties} />)
    expect(screen.getByText('ضد')).toBeInTheDocument()
    expect(screen.getByText('أمانة منطقة الرياض')).toBeInTheDocument()
    expect(screen.getByText(/\+ خبير/)).toBeInTheDocument()
    expect(screen.getByText('موكّلنا:', { exact: false })).toBeInTheDocument()
  })

  it('shows the full chips with our client marked', () => {
    render(<PartyChips ours="رواسي الخليج" clientRole="plaintiff" parties={parties.slice(1, 2)} />)
    expect(screen.getByText('موكّلنا')).toBeInTheDocument()
    expect(screen.getByText('مدّعٍ')).toBeInTheDocument()
    expect(screen.getByText('مدّعى عليه')).toBeInTheDocument()
  })
})

describe('record kit', () => {
  it('AttentionList renders nothing at all when there is nothing to do', () => {
    const { container } = render(<AttentionList id="att" items={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('AttentionList shows each item with its action', () => {
    render(<AttentionList id="att" items={[{
      key: 'h1', tone: 'danger', icon: <Gavel />, kind: 'جلسة انقضت دون محضر',
      code: { label: 'C-0008', href: '/cases/1' }, title: { label: 'الطعن في قرار', href: '/hearings/1' },
      action: { label: 'تسجيل المحضر', href: '/hearings/1/minutes' },
    }]} />)
    expect(screen.getByRole('heading', { name: 'يحتاج متابعة' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'تسجيل المحضر' })).toHaveAttribute('href', '/hearings/1/minutes')
  })

  it('Masthead lists only the registry values that exist, each copyable', () => {
    render(<Masthead icon={<Gavel />} eyebrow="ملف عميل" title="شركة" registry={[
      { label: 'السجل التجاري', value: '1010778899' },
      { label: 'الرقم الضريبي', value: null },
    ]} />)
    expect(screen.getByText('1010778899')).toBeInTheDocument()
    expect(screen.queryByText('الرقم الضريبي')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'نسخ السجل التجاري' })).toBeInTheDocument()
  })

  it('DateLeaf prints the Arabic month over a Western-digit day', () => {
    const { container } = render(<DateLeaf date="2026-10-22" />)
    expect(container.textContent).toBe('أكتوبر22')
  })

  it('StatusStrip and Timeline render their labelled cells and events', () => {
    render(<>
      <StatusStrip label="موقف القضية" cells={[{ key: 'n', icon: <Gavel />, tone: 'gold', label: 'الجلسة القادمة', value: 'الخميس 22 أكتوبر' }]} />
      <Timeline label="مسار القضية" items={[{ key: 'h', state: 'done', icon: <Gavel />, date: '13 أغسطس', what: 'جلسة مرافعة', rows: [{ k: 'قرار المحكمة', v: 'تأجيل' }] }]} />
    </>)
    expect(screen.getByRole('region', { name: 'موقف القضية' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'مسار القضية' })).toBeInTheDocument()
    expect(screen.getByText('قرار المحكمة')).toBeInTheDocument()
  })
})
