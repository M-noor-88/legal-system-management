import { useEffect, useState } from 'react'
import { Loader2, Power } from 'lucide-react'
import { Dialog } from '@/Components/ui/Dialog'
import { btn } from '@/Components/ui/buttonStyles'
import type { CustodyItem } from '@/types/users'
import { CustodyList } from './CustodyList'

/**
 * Switching an account off (PLT-16 a). The account leaves at once — every
 * session ends — so what it still holds is shown first, and switching off a
 * holder of open work takes an explicit tick. The server asks for the same
 * acknowledgement (`acknowledge_custody`), so the tick is not decoration.
 *
 * `custody` is undefined while the deferred prop is still in flight: the
 * button waits for it rather than let the decision be made blind.
 */
export function DeactivateDialog({ open, name, custody, processing, onConfirm, onClose }: {
  open: boolean
  name: string
  custody: CustodyItem[] | undefined
  processing: boolean
  onConfirm: (acknowledged: boolean) => void
  onClose: () => void
}) {
  const [acknowledged, setAcknowledged] = useState(false)
  const holds = (custody?.length ?? 0) > 0

  useEffect(() => { if (!open) setAcknowledged(false) }, [open])

  const ready = custody !== undefined && (!holds || acknowledged)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      tone="danger"
      icon={<Power />}
      title={`تعطيل حساب ${name}`}
      description="يخرج من النظام على كل أجهزته فوراً، ولا يستطيع الدخول حتى يُعاد تفعيله."
      footer={(
        <>
          <button type="button" onClick={() => onConfirm(acknowledged)} disabled={!ready || processing} className={btn('danger')}>
            {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Power aria-hidden="true" />}
            تعطيل الحساب
          </button>
          <button type="button" onClick={onClose} className={btn('ghost')}>إلغاء</button>
        </>
      )}
    >
      {custody === undefined ? (
        <p className="flex items-center gap-2 text-[13px] text-subtle">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          جارٍ التحقق من العهدة المفتوحة…
        </p>
      ) : holds ? (
        <div className="grid gap-3">
          <p className="text-[13px] text-ink-2">
            ما زال بيده عمل مفتوح. لا يُحذف شيء منه، لكنه يبقى بلا متابعة حتى يُسنَد إلى غيره:
          </p>
          <CustodyList items={custody} />
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-warning-line bg-warning-soft px-3 py-2.5 text-[13px] font-semibold text-ink">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-navy-800"
            />
            راجعتُ العهدة المفتوحة، وأريد تعطيل الحساب الآن.
          </label>
        </div>
      ) : (
        <p className="text-[13px] text-ink-2">لا عهدة مفتوحة بيده: لا قضايا ولا جلسات قادمة ولا مهام مفتوحة.</p>
      )}
    </Dialog>
  )
}
