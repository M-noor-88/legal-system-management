import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Briefcase, ChevronLeft, MessageSquare, Plus } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { Pager } from '@/Components/ui/DataTable'
import { ViewToggle, useViewMode } from '@/Components/shared/ViewToggle'
import {
    CARD, RISE, STACK, Badge, PortalEmpty, PortalPageHead, fmtDate,
} from '@/Components/portal/PortalKit'
import { portalStatus } from '@/lib/advisory'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'

interface RequestRow {
    id:             string
    request_number: string
    subject:        string
    type:           string
    status:         string
    created_at:     string
    comments_count: number
}

interface Props {
    requests: {
        data:          RequestRow[]
        current_page:  number
        last_page:     number
        per_page:      number
        total:         number
        from:          number | null
        to:            number | null
        prev_page_url: string | null
        next_page_url: string | null
    }
    tab:       string | null
    tabCounts: { awaiting: number; active: number; closed: number }
    canSubmit: boolean
}

/**
 * The company's own requests.
 *
 * Ordered by the only question a client opens this page with: is anything
 * waiting on ME. The seven internal statuses are folded into three (see
 * PORTAL_STATUS) — telling a client «بانتظار الاعتماد الداخلي» describes a queue
 * inside the firm that they have no part in and cannot act on.
 */
export default function PortalRequestsIndex({ requests, tab, tabCounts, canSubmit }: Props) {
    const type = useLookup('legal_request_type')
    // Cards by default: this list answers «هل ينتظرني شيء؟», and a card carries
    // the subject at a readable size. The table is for the company whose file
    // has grown past a screenful — see useViewMode for why it is per-screen.
    const [view, setView] = useViewMode('portal.requests')

    const tabs: { key: string | null; label: string; count: number }[] = [
        { key: null,       label: 'الكل',            count: tabCounts.awaiting + tabCounts.active + tabCounts.closed },
        { key: 'awaiting', label: 'بانتظار اعتمادكم', count: tabCounts.awaiting },
        { key: 'active',   label: 'جارية',           count: tabCounts.active },
        { key: 'closed',   label: 'منتهية',          count: tabCounts.closed },
    ]

    function go(key: string | null) {
        router.get('/portal/requests', key ? { tab: key } : {}, { preserveState: true, replace: true })
    }

    return (
        <PortalLayout title="الطلبات القانونية">
            <Head title="طلباتي القانونية" />

            <PortalPageHead
                icon={<Briefcase className="size-6" />}
                title="طلباتي القانونية"
                subtitle={`${requests.total} طلب مسجّل باسمكم`}
                /* A fragment is always truthy, so the outer guard is what stops
                   PageHead from rendering an empty actions row. */
                actions={(requests.data.length > 0 || canSubmit) && (
                    <>
                        {/* Withheld on an empty list: a choice between two ways
                            of showing nothing is not a choice. */}
                        {requests.data.length > 0 && (
                            <ViewToggle value={view} onChange={setView} label="طريقة عرض الطلبات" />
                        )}
                        {canSubmit && (
                            <Link
                                href="/portal/requests/create"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c9a227] px-3.5 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#b8902a]"
                            >
                                <Plus className="size-4" />طلب جديد
                            </Link>
                        )}
                    </>
                )}
            />

            <div role="tablist" aria-label="حالة الطلبات" className="mb-4 flex flex-wrap gap-1.5">
                {tabs.map((t) => {
                    const on = (tab ?? null) === t.key
                    return (
                        <button
                            key={t.key ?? 'all'}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            onClick={() => go(t.key)}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[13px] font-bold transition-colors',
                                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                                on
                                    ? 'border-[#1e2f54] bg-[#1e2f54] text-white'
                                    : 'border-[#e3e8f0] bg-white text-[#5b6677] hover:border-[#cfd7e3] hover:text-[#1e2f54]',
                            )}
                        >
                            {t.label}
                            <span dir="ltr" className={cn(
                                'rounded-full px-1.5 text-[11px] font-bold tabular-nums',
                                on ? 'bg-white/15 text-white' : 'bg-[#eef1f6] text-[#5b6677]',
                            )}>
                                {t.count}
                            </span>
                        </button>
                    )
                })}
            </div>

            {requests.data.length === 0 ? (
                <div className={CARD}>
                    <PortalEmpty
                        icon={<Briefcase className="size-7" />}
                        title={tab ? 'لا طلبات في هذا القسم' : 'لم تُرسلوا أي طلب بعد'}
                        description={tab
                            ? 'جرّبوا قسماً آخر لمتابعة بقية طلباتكم.'
                            : 'أرسلوا طلبكم الأول وسيصل المكتب فوراً ويتولّاه أحد المستشارين.'}
                    />
                </div>
            ) : (
                <>
                    {view === 'table' ? (
                        /* `relative` is load-bearing on the scroller — see the
                           note in Advisory/Requests/Index: an absolutely
                           positioned child (the sr-only header) escapes an
                           un-positioned scroller and extends the DOCUMENT's
                           horizontal scroll area. */
                        <motion.div variants={RISE} initial="initial" animate="animate" className={cn(CARD, 'overflow-hidden')}>
                            <div className="relative overflow-x-auto">
                                <table className="w-full text-right">
                                    <thead>
                                        <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                                            <th scope="col" className="px-5 py-3 font-semibold">الطلب</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">النوع</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">الحالة</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">التاريخ</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">التعليقات</th>
                                            <th scope="col" className="px-5 py-3 font-semibold">
                                                <span className="sr-only">فتح</span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {requests.data.map((r) => {
                                            const st = portalStatus(r.status)
                                            return (
                                                <tr
                                                    key={r.id}
                                                    onClick={() => router.visit(`/portal/requests/${r.id}`)}
                                                    className="cursor-pointer border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]"
                                                >
                                                    <td className="px-5 py-3.5">
                                                        {/* A real link, not only a row handler: keyboard and
                                                            middle-click reach the request the same way. */}
                                                        <Link
                                                            href={`/portal/requests/${r.id}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            dir="ltr"
                                                            className="block rounded text-right font-mono text-[12.5px] font-bold text-[#1e2f54] transition-colors hover:text-[#b8902a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45"
                                                        >
                                                            {r.request_number}
                                                        </Link>
                                                        <span className="mt-0.5 block max-w-[340px] truncate text-[13.5px] font-semibold text-[#1c2434]">
                                                            {r.subject}
                                                        </span>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-[#5b6677]">
                                                        {type.label(r.type)}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        <Badge tone={st.tone}>{st.label}</Badge>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-[#8a94a6]">
                                                        {fmtDate(r.created_at)}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5 text-[12.5px] text-[#5b6677]">
                                                        {r.comments_count > 0 ? (
                                                            <span className="inline-flex items-center gap-1">
                                                                <MessageSquare className="size-3.5 text-[#8a94a6]" />
                                                                <span dir="ltr" className="tabular-nums">{r.comments_count}</span>
                                                            </span>
                                                        ) : '—'}
                                                    </td>
                                                    <td className="px-5 py-3.5">
                                                        <ChevronLeft className="size-4 text-[#cfd7e3]" />
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <Pager page={requests} unitLabel="طلب" />
                        </motion.div>
                    ) : (
                    <motion.div
                        variants={STACK}
                        initial="initial"
                        animate="animate"
                        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
                    >
                        {requests.data.map((r) => {
                            const st = portalStatus(r.status)
                            return (
                                <motion.button
                                    key={r.id}
                                    variants={RISE}
                                    onClick={() => router.visit(`/portal/requests/${r.id}`)}
                                    aria-label={`فتح الطلب ${r.request_number}`}
                                    className={cn(
                                        CARD,
                                        'group flex flex-col gap-3 p-5 text-right transition-colors',
                                        'hover:border-[#c9a227] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45',
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span dir="ltr" className="rounded-md bg-[#f4f6fa] px-2 py-0.5 font-mono text-[12px] font-bold text-[#1e2f54]">
                                            {r.request_number}
                                        </span>
                                        <Badge tone={st.tone}>{st.label}</Badge>
                                    </div>

                                    <p className="line-clamp-2 text-[14px] font-bold leading-relaxed text-[#1c2434]">
                                        {r.subject}
                                    </p>

                                    <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8a94a6]">
                                        <span>{type.label(r.type)}</span>
                                        <span>{fmtDate(r.created_at)}</span>
                                        {r.comments_count > 0 && (
                                            <span className="inline-flex items-center gap-1">
                                                <MessageSquare className="size-3.5" />
                                                <span dir="ltr" className="tabular-nums">{r.comments_count}</span>
                                            </span>
                                        )}
                                        <ChevronLeft className="ms-auto size-4 text-[#cfd7e3] transition-colors group-hover:text-[#c9a227]" />
                                    </div>
                                </motion.button>
                            )
                        })}
                    </motion.div>
                    )}

                    {/* The portal's first paginated list: a company with an active
                        file accumulates requests faster than any other record.
                        The table carries its own pager inside the same card, so
                        this one belongs to the card grid alone. */}
                    {view === 'cards' && (
                        <div className={cn(CARD, 'mt-4')}>
                            <Pager page={requests} unitLabel="طلب" />
                        </div>
                    )}
                </>
            )}
        </PortalLayout>
    )
}
