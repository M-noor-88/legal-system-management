import { useState } from 'react'
import { Link, router } from '@inertiajs/react'
import { Check, ListChecks, Plus } from 'lucide-react'
import { Pill, TONE } from '@/Components/dashboard/kit'
import { Segmented } from '@/Components/form/Segmented'
import { ListEmpty } from '@/Components/list/PageHead'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { notify } from '@/lib/notify'
import { taskStatus } from '@/lib/statuses'
import { formatDay, formatWeekdayDay, relativeDays } from '@/lib/format'
import { reminderText } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { CaseTask } from '@/types/cases'

type Lens = 'open' | 'done' | 'all'

/** The case's tasks — open first — completed in place, with the tasks page's confirmation. */
export function CaseTasksTab({ caseId, tasks, canCreate }: { caseId: string; tasks: CaseTask[]; canCreate: boolean }) {
  const priorities = useLookup('task_priority')
  const { confirm, confirmDialog } = useConfirm()
  const open = tasks.filter((t) => t.status !== 'completed')
  const [lens, setLens] = useState<Lens>(open.length > 0 ? 'open' : 'all')
  const shown = lens === 'all' ? tasks : lens === 'open' ? open : tasks.filter((t) => t.status === 'completed')

  async function complete(t: CaseTask) {
    const ok = await confirm({
      title: `تأكيد إنجاز «${t.title}»؟`,
      message: 'ستُنقل المهمة إلى حالة «مكتملة» ويتوقف تذكيرها. يمكن لأصحاب الصلاحية تعديلها لاحقاً.',
      confirmLabel: 'إنجاز المهمة',
      tone: 'gold',
    })
    if (ok) {
      router.post(`/tasks/${t.id}/complete`, {}, {
        preserveScroll: true,
        onError: () => notify.error('تعذّر إنجاز المهمة'),
      })
    }
  }

  const create = canCreate && (
    <Link href={`/tasks/create?case_id=${caseId}`} className={btn('primary', 'sm')}>
      <Plus aria-hidden="true" />مهمة جديدة
    </Link>
  )

  if (tasks.length === 0) {
    return (
      <ListEmpty icon={<ListChecks />} title="لا مهام على القضية" actions={create}>
        المهام تحفظ ما يجب فعله قبل الجلسة القادمة ومن يتولّاه ومتى.
      </ListEmpty>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
        <Segmented<Lens>
          label="حالة المهام"
          size="sm"
          value={lens}
          onChange={setLens}
          options={[
            { value: 'open', label: `المفتوحة ${open.length}` },
            { value: 'done', label: `المكتملة ${tasks.length - open.length}` },
            { value: 'all', label: `الكل ${tasks.length}` },
          ]}
        />
        {create && <span className="ms-auto">{create}</span>}
      </div>

      {shown.length === 0 ? (
        <p className="px-4 py-6 text-center text-[12.5px] text-subtle">لا مهام في هذا التصنيف.</p>
      ) : (
        <ul>
          {shown.map((t) => {
            const done = t.status === 'completed'
            const status = taskStatus(t.status)
            const meta = done
              ? [t.assignee, `استحقت ${formatDay(t.due)}`]
              : [
                  t.assignee,
                  `أولوية ${priorities.label(t.priority)}`,
                  `تستحق ${formatWeekdayDay(t.due)} (${relativeDays(t.days)})`,
                  t.reminder > 0 ? reminderText(t.reminder) : null,
                ]
            return (
              <li key={t.id} className={cn('grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line-2 px-4 py-2.5 first:border-t-0', done && 'opacity-75')}>
                <span aria-hidden="true" className={cn('grid size-[30px] place-items-center rounded-lg [&>svg]:size-[15px]', TONE[status.tone])}>
                  {done ? <Check /> : <ListChecks />}
                </span>
                <div className="min-w-0">
                  {t.can.view ? (
                    <Link href={`/tasks/${t.id}`} className={cn('block truncate text-[13px] font-bold text-ink hover:text-navy-700 hover:underline', done && 'line-through decoration-line-strong')}>{t.title}</Link>
                  ) : (
                    <span className={cn('block truncate text-[13px] font-bold text-ink', done && 'line-through decoration-line-strong')}>{t.title}</span>
                  )}
                  <div className="truncate text-[12px] text-subtle">{meta.filter(Boolean).join(' · ')}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Pill tone={status.tone}>{status.label}</Pill>
                  {t.can.complete && (
                    <button
                      type="button"
                      onClick={() => void complete(t)}
                      aria-label={`إنجاز المهمة «${t.title}»`}
                      className="grid size-[30px] place-items-center rounded-lg border border-transparent text-subtle transition-colors hover:bg-success-soft hover:text-success focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
                    >
                      <Check className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {confirmDialog}
    </>
  )
}
