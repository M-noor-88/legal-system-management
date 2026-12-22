import { Head, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  History, Plus, Pencil, Trash2, SlidersHorizontal, ChevronRight, ChevronLeft, ArrowLeft,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { CARD, T, STACK, RISE, PageShell, PageHead, Badge, Empty } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface ActivityProperties { attributes?: Record<string, unknown>; old?: Record<string, unknown> }

interface ActivityEntry {
  id: number
  event: string | null
  description: string
  subject_type: string | null
  subject_label: string
  subject_id: string | null
  causer: string | null
  properties: ActivityProperties
  created_at: string
}

interface Props extends PageProps {
  logs: PaginatedData<ActivityEntry>
  filters: { subject_type?: string; causer_id?: string; from?: string; to?: string }
  subjectTypes: { value: string; name: string }[]
  causers: { value: string; name: string }[]
}

const EVENT: Record<string, { label: string; tone: string; icon: React.ReactNode }> = {
  created: { label: 'إنشاء', tone: T.success, icon: <Plus className="size-[18px]" /> },
  updated: { label: 'تعديل', tone: T.info,    icon: <Pencil className="size-[18px]" /> },
  deleted: { label: 'حذف',   tone: T.danger,  icon: <Trash2 className="size-[18px]" /> },
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'نعم' : 'لا'
  const s = String(v)
  return s.length > 40 ? `${s.slice(0, 40)}…` : s
}

export default function AuditLog({ logs, filters, subjectTypes, causers }: Props) {
  function applyFilter(extra: Record<string, string>) {
    router.get('/settings/audit', { ...filters, ...extra }, { preserveState: true, replace: true, preserveScroll: true })
  }

  return (
    <AppLayout>
      <Head title="سجل النشاط" />
      <PageWrapper>
        <PageShell>
          <PageHead
            icon={<History className="size-6" />}
            title="سجل النشاط"
            subtitle="سجل تدقيق لكل التغييرات على بيانات النظام — من قام بها ومتى وماذا تغيّر"
          />

          <SettingsTabs />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
            {/* Filters */}
            <motion.div variants={RISE} className={cn(CARD, 'p-4')}>
              <div className="flex flex-wrap items-end gap-3">
                <Field label="نوع السجل">
                  <select value={filters.subject_type ?? ''} onChange={(e) => applyFilter({ subject_type: e.target.value })} className={SELECT}>
                    <option value="">كل الأنواع</option>
                    {subjectTypes.map((s) => <option key={s.value} value={s.value}>{s.name}</option>)}
                  </select>
                </Field>
                <Field label="المستخدم">
                  <select value={filters.causer_id ?? ''} onChange={(e) => applyFilter({ causer_id: e.target.value })} className={SELECT}>
                    <option value="">كل المستخدمين</option>
                    {causers.map((c) => <option key={c.value} value={c.value}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="من تاريخ">
                  <input type="date" dir="ltr" value={filters.from ?? ''} onChange={(e) => applyFilter({ from: e.target.value })} className={SELECT} />
                </Field>
                <Field label="إلى تاريخ">
                  <input type="date" dir="ltr" value={filters.to ?? ''} onChange={(e) => applyFilter({ to: e.target.value })} className={SELECT} />
                </Field>
                {(filters.subject_type || filters.causer_id || filters.from || filters.to) && (
                  <button
                    onClick={() => router.get('/settings/audit', {}, { replace: true, preserveScroll: true })}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#e3e8f0] bg-white px-3 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#d24a4a]"
                  >
                    <SlidersHorizontal className="size-3.5" />
                    مسح الفلتر
                  </button>
                )}
                <span className="ms-auto self-center text-[12.5px] text-[#8a94a6]">{logs.total.toLocaleString('en-US')} سجل</span>
              </div>
            </motion.div>

            {/* Timeline */}
            <motion.div variants={RISE} className={CARD}>
              <div className="p-3">
                {logs.data.length === 0 ? (
                  <Empty icon={<History className="size-7" />} title="لا توجد سجلات" description="لم يُسجَّل أي نشاط مطابق للفلتر المحدد." />
                ) : (
                  <ul className="space-y-1">
                    {logs.data.map((a) => {
                      const ev = EVENT[a.event ?? ''] ?? { label: a.description, tone: T.neutral, icon: <History className="size-[18px]" /> }
                      const newVals = a.properties?.attributes ?? {}
                      const oldVals = a.properties?.old ?? {}
                      const keys = Array.from(new Set([...Object.keys(oldVals), ...Object.keys(newVals)])).slice(0, 6)
                      const d = new Date(a.created_at)
                      return (
                        <li key={a.id} className="flex gap-3 rounded-xl p-3 transition-colors hover:bg-[#fafbfd]">
                          <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', ev.tone)}>{ev.icon}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-[13.5px] font-bold text-[#1c2434]">
                                {a.causer ?? 'النظام'}
                              </span>
                              <Badge tone={ev.tone}>{ev.label}</Badge>
                              <span className="text-[13px] text-[#5b6677]">{a.subject_label}</span>
                              {a.subject_id && <span dir="ltr" className="font-mono text-[11px] text-[#8a94a6]">#{String(a.subject_id).slice(0, 8)}</span>}
                            </div>

                            {a.event === 'updated' && keys.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {keys.map((k) => (
                                  <span key={k} className="inline-flex items-center gap-1 rounded-md bg-[#f4f6fa] px-2 py-1 text-[11.5px]">
                                    <span className="font-semibold text-[#5b6677]" dir="ltr">{k}</span>
                                    <span className="text-[#b04a4a] line-through" dir="ltr">{fmtVal(oldVals[k])}</span>
                                    <ArrowLeft className="size-3 text-[#8a94a6]" />
                                    <span className="font-semibold text-[#1f9d6b]" dir="ltr">{fmtVal(newVals[k])}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <time className="shrink-0 text-end text-[11.5px] text-[#8a94a6]" dir="ltr">
                            {d.toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}
                            <br />
                            {d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}
                          </time>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {logs.last_page > 1 && (
                <div className="flex items-center justify-between border-t border-[#eef1f6] px-5 py-3">
                  <span className="text-[12.5px] text-[#8a94a6]">صفحة {logs.current_page} من {logs.last_page}</span>
                  <div className="flex gap-2">
                    <PagerButton disabled={!logs.prev_page_url} onClick={() => logs.prev_page_url && router.get(logs.prev_page_url, {}, { preserveScroll: true })}>
                      <ChevronRight className="size-4" /> السابق
                    </PagerButton>
                    <PagerButton disabled={!logs.next_page_url} onClick={() => logs.next_page_url && router.get(logs.next_page_url, {}, { preserveScroll: true })}>
                      التالي <ChevronLeft className="size-4" />
                    </PagerButton>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}

const SELECT = 'h-10 rounded-md border border-slate-200 bg-white px-3 text-sm transition-colors focus:border-[#1e2f54] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/20'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</label>
      {children}
    </div>
  )
}

function PagerButton({ children, disabled, onClick }: { children: React.ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8f0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#1e2f54] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  )
}
