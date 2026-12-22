import { ShieldAlert } from 'lucide-react'

/**
 * Shown on «حسابي» while the account's password was set by somebody else.
 * EnsurePasswordIsFresh sends every other page here until it is changed, so
 * the page must say why — otherwise it reads as a broken menu.
 */
export function ForcedChangeNotice() {
  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl border border-warning-line bg-warning-soft px-4 py-3.5 text-warning">
      <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <b className="block text-[14px] text-ink">اختر كلمة مرور جديدة للمتابعة</b>
        <p className="mt-0.5 text-[13px] text-ink-2">
          عُيّنت كلمة مرورك الحالية من قِبل غيرك. بعد تغييرها تُفتح لك بقية الصفحات.
        </p>
      </div>
    </div>
  )
}
