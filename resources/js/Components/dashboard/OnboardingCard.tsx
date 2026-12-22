import { Link } from '@inertiajs/react'
import { Check, ListChecks } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCount } from '@/lib/format'
import { Card, CardHead } from './kit'
import type { Onboarding } from './types'

const STEPS: Record<Onboarding['steps'][number]['key'], { label: string; action: string }> = {
  office:   { label: 'بيانات المكتب والرقم الضريبي',      action: 'إعدادات المكتب' },
  users:    { label: 'إضافة المستخدمين وتحديد صلاحياتهم', action: 'إضافة مستخدم' },
  clients:  { label: 'تسجيل أول عميل',                     action: 'تسجيل عميل' },
  cases:    { label: 'فتح أول قضية',                       action: 'فتح قضية' },
  invoices: { label: 'إصدار أول فاتورة',                   action: 'إصدار فاتورة' },
}

/**
 * The first-run state. While the office holds no client and no case every
 * figure would read zero, so the page says what to do next instead.
 */
export function OnboardingCard({ onboarding }: { onboarding: Onboarding }) {
  const done = onboarding.steps.filter((s) => s.done).length
  const total = onboarding.steps.length

  return (
    <Card className="mb-4" labelledBy="dash-onboarding">
      <CardHead
        id="dash-onboarding"
        tone="gold"
        icon={<ListChecks className="size-4" />}
        title="تجهيز المكتب"
        subtitle={<>أُنجزت <span dir="ltr">{formatCount(done)}</span> من <span dir="ltr">{formatCount(total)}</span> خطوات</>}
      />
      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        <div>
          <p className="text-[13px] text-muted">تظهر المؤشرات وجدول الأسبوع والتحصيل هنا تلقائياً بعد تسجيل أول عميل وفتح أول قضية.</p>
          <div
            role="progressbar"
            aria-label="تقدّم تجهيز المكتب"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="mt-3 h-2 overflow-hidden rounded bg-line-2"
          >
            <span className="block h-full rounded bg-navy-700" style={{ width: `${(done / Math.max(total, 1)) * 100}%` }} />
          </div>
        </div>
        <ol className="grid gap-0.5">
          {onboarding.steps.map((s, i) => (
            <li key={s.key} className="grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-surface-2">
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-[26px] place-items-center rounded-full border-[1.5px] text-[12px] font-extrabold',
                  s.done ? 'border-success bg-success text-white' : 'border-[#cfd6e2] text-subtle',
                )}
              >
                {s.done ? <Check className="size-3.5" /> : <span dir="ltr">{i + 1}</span>}
              </span>
              <span className={cn('text-[13px]', s.done ? 'text-muted line-through decoration-[#c3cad6]' : 'font-semibold text-ink')}>
                {STEPS[s.key].label}
                {s.done && <span className="sr-only"> — مكتملة</span>}
              </span>
              {!s.done && s.href ? (
                <Link
                  href={s.href}
                  className="inline-flex h-[30px] items-center whitespace-nowrap rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-navy-800 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                >
                  {STEPS[s.key].action}
                </Link>
              ) : <span />}
            </li>
          ))}
        </ol>
      </div>
    </Card>
  )
}
