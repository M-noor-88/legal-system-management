import { Users } from 'lucide-react'
import { formatCount } from '@/lib/format'
import { Card, CardHead, EmptyBlock, Initial, TONE } from './kit'
import { cn } from '@/lib/utils'
import type { TeamRow } from './types'

/**
 * «عبء العمل على الفريق» — grouped by the person work is assigned to
 * (`lawyer_id`, `assigned_to`), never by role name, so admin-created roles
 * appear like any other. Shown only to a user who sees every case and task.
 */
export function TeamCard({ team }: { team: TeamRow[] }) {
  const maxTasks = Math.max(1, ...team.map((t) => t.openTasks))
  const showHearings = team.some((t) => t.hearings7 !== null)

  return (
    <Card weight="soft" labelledBy="dash-team">
      <CardHead id="dash-team" icon={<Users className="size-4" />} title="عبء العمل على الفريق" subtitle="حسب المُسنَد إليه" />

      {team.length === 0 ? (
        <EmptyBlock icon={<Users className="size-5" />} title="لا أعمال مُسندة بعد">
          يُحسب العبء من القضايا النشطة والجلسات والمهام المُسندة لكل موظف.
        </EmptyBlock>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-[11.5px] font-bold text-muted">
                <th scope="col" className="px-4 py-2 text-start font-bold">الموظف</th>
                <th scope="col" className="px-2 py-2 text-center font-bold">قضايا</th>
                {showHearings && <th scope="col" className="px-2 py-2 text-center font-bold leading-tight">جلسات<br />7 أيام</th>}
                <th scope="col" className="px-2 py-2 text-start font-bold">مهام مفتوحة</th>
                <th scope="col" className="px-4 py-2 text-center font-bold">متأخرة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {team.map((t) => (
                <tr key={t.userId} className="hover:bg-navy-25">
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2 whitespace-nowrap"><Initial name={t.name} />{t.name}</span>
                  </td>
                  <td className="px-2 py-2.5 text-center tabular-nums">{t.activeCases ? formatCount(t.activeCases) : <span className="text-subtle">—</span>}</td>
                  {showHearings && (
                    <td className="px-2 py-2.5 text-center tabular-nums">{t.hearings7 ? formatCount(t.hearings7) : <span className="text-subtle">—</span>}</td>
                  )}
                  <td className="px-2 py-2.5">
                    <span className="flex min-w-[96px] items-center gap-2">
                      <span className="min-w-[16px] font-bold tabular-nums">{formatCount(t.openTasks)}</span>
                      <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded bg-line-2">
                        <span className="block h-full rounded bg-navy-700" style={{ width: `${(t.openTasks / maxTasks) * 100}%` }} />
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {t.overdueTasks > 0
                      ? <span dir="ltr" className={cn('rounded-full px-1.5 text-[11.5px] font-extrabold leading-5', TONE.danger)}>{formatCount(t.overdueTasks)}</span>
                      : <span className="text-subtle">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
