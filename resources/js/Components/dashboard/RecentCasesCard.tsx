import { Link } from '@inertiajs/react'
import { Scale } from 'lucide-react'
import { usePermissions } from '@/lib/permissions'
import { formatDay } from '@/lib/format'
import { Card, CardHead, Code, EmptyBlock, Initial, MoreLink } from './kit'
import type { RecentCase } from './types'

/** The six most recently opened cases the user may see. */
export function RecentCasesCard({ cases, own }: { cases: RecentCase[]; own: boolean }) {
  const { can } = usePermissions()

  return (
    <Card weight="soft" labelledBy="dash-recent">
      <CardHead id="dash-recent" icon={<Scale className="size-4" />} title={own ? 'أحدث قضاياي' : 'أحدث القضايا'}>
        {can('cases.viewAny') && <MoreLink href="/cases">كل القضايا</MoreLink>}
      </CardHead>

      {cases.length === 0 ? (
        <EmptyBlock
          icon={<Scale className="size-5" />}
          title={own ? 'لا قضايا مُسندة إليك بعد' : 'لم تُفتح قضايا بعد'}
          action={can('cases.create') ? { label: 'فتح قضية', href: '/cases/create' } : null}
        >
          تظهر هنا أحدث القضايا مع محاميها ومحكمتها.
        </EmptyBlock>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-[11.5px] text-muted">
                <th scope="col" className="whitespace-nowrap px-4 py-2 text-start font-bold">رقم القضية</th>
                <th scope="col" className="px-3 py-2 text-start font-bold">الموضوع · العميل والمحكمة</th>
                <th scope="col" className="whitespace-nowrap px-3 py-2 text-start font-bold">المحامي المسؤول</th>
                <th scope="col" className="whitespace-nowrap px-4 py-2 text-start font-bold">تاريخ القيد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {cases.map((c) => (
                <tr key={c.id} className="hover:bg-navy-25">
                  <td className="px-4 py-2.5 align-middle"><Code>{c.caseNumber}</Code></td>
                  <td className="w-full min-w-[200px] max-w-0 px-3 py-2.5">
                    <Link href={`/cases/${c.id}`} className="block truncate rounded font-semibold text-ink underline-offset-[3px] hover:text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70">
                      {c.subject}
                    </Link>
                    <span className="block truncate text-[12px] text-subtle">
                      <span className="me-1.5 inline-block rounded-[5px] bg-line-2 px-1.5 text-[11px] font-bold leading-[17px] text-ink-2">{c.type}</span>
                      {[c.client, c.court].filter(Boolean).join(' · ')}
                      {c.sourceRequest && <> · نشأت من الطلب <span dir="ltr" className="font-mono">{c.sourceRequest}</span></>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {c.lawyer ? <span className="inline-flex items-center gap-2"><Initial name={c.lawyer} />{c.lawyer}</span> : <span className="text-subtle">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-subtle">{c.filedAt ? formatDay(c.filedAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
