import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { formatCount, type NounForms } from '@/lib/format'

export interface AppliedChip {
  key: string
  label: string
  onRemove: () => void
}

/** «10 عملاء», «11 عميلاً», «عميلان» → the noun alone after «من N». */
function unitFor(n: number, unit: NounForms): string {
  if (n === 1) return unit.one.split(' ')[0]
  if (n === 2) return unit.two
  const rem = n % 100
  return rem >= 3 && rem <= 10 ? unit.few : unit.many
}

/**
 * The applied-filters line under the toolbar: each filter a removable chip, a
 * «مسح الكل», and the range on the far side — «1–10 من 10 عملاء». `note` sits
 * before the range — the cases list states its order there.
 */
export function AppliedBar({ chips, onClearAll, range, unit, note }: {
  chips: AppliedChip[]
  onClearAll: () => void
  range: { from: number | null; to: number | null; total: number }
  unit: NounForms
  note?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-2 bg-surface-2 px-3.5 py-[9px] text-[12.5px] text-subtle">
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.length === 0 ? (
          <span>لا عوامل تصفية مطبّقة</span>
        ) : (
          <>
            {chips.map((c) => (
              <span key={c.key} className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-white pe-1 ps-[9px] text-[12px] font-semibold text-ink-2">
                {c.label}
                <button
                  type="button"
                  onClick={c.onRemove}
                  aria-label={`إزالة: ${c.label}`}
                  className="grid size-[18px] place-items-center rounded-full text-faint transition-colors hover:bg-line-2 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={onClearAll}
              className="rounded text-[12.5px] font-bold text-navy-700 transition-colors hover:text-gold-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
            >
              مسح الكل
            </button>
          </>
        )}
      </div>
      <span aria-live="polite">
        {note && <>{note}{' · '}</>}
        {range.total > 0 ? (
          <>
            <b dir="ltr" className="tabular-nums text-ink-2">{range.from}–{range.to}</b>
            {' من '}
            <b dir="ltr" className="tabular-nums text-ink-2">{formatCount(range.total)}</b>
            {' '}{unitFor(range.total, unit)}
          </>
        ) : 'لا نتائج'}
      </span>
    </div>
  )
}
