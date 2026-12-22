import { useState, type ReactNode } from 'react'
import { Head, Link, router } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  FolderOpen, Folder, FileText, FileSpreadsheet, Image as ImageIcon, File,
  Download, Trash2, Search, ChevronDown, ChevronLeft, ChevronRight,
  X, Share2, HardDrive, Layers, UploadCloud, AlertTriangle,
  LayoutGrid, List, ArrowRight, Clock, Files, User,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { Modal } from '@/Components/ui/Modal'
import {
  PageShell, PageHead, StatCard, Empty, Badge, CardHead,
  T, CARD, BTN, STACK, RISE, fmtDate,
} from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import type { PaginatedData } from '@/types/models'
import type { PageProps } from '@/types/inertia'

type DocRow = {
  id: string
  name: string
  file_type: string | null
  file_size: number | null
  is_client_upload: boolean
  is_shared_with_client: boolean
  created_at: string
  uploader: { id: string; name: string } | null
  case: { id: string; case_number: string; subject: string } | null
  can_delete: boolean
}

type Folder = {
  id: string
  case_number: string
  subject: string
  client_name: string | null
  file_count: number
  total_size: number
  shared_count: number
  last_upload: string
}

type ActiveCase = { id: string; case_number: string; subject: string; client_name: string | null }

interface Props extends PageProps {
  documents: PaginatedData<DocRow>
  folders: Folder[]
  activeCase: ActiveCase | null
  stats: { total: number; total_size: number; shared: number; client_uploads: number }
  types: string[]
  filters: { search?: string; case_id?: string; type?: string; shared?: string }
  can: { toggleShare: boolean }
}

type ViewMode = 'grid' | 'list'

const TYPE_LABELS: Record<string, string> = {
  pdf: 'PDF', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel',
  jpg: 'صورة', jpeg: 'صورة', png: 'صورة',
}

/** File-kind → icon + soft tone. */
function fileMeta(type?: string | null): { Icon: LucideIcon; tone: string } {
  const t = (type ?? '').toLowerCase()
  if (t === 'pdf') return { Icon: FileText, tone: T.danger }
  if (t === 'doc' || t === 'docx') return { Icon: FileText, tone: T.info }
  if (t === 'xls' || t === 'xlsx') return { Icon: FileSpreadsheet, tone: T.success }
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(t)) return { Icon: ImageIcon, tone: T.gold }
  return { Icon: File, tone: T.neutral }
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1048576).toFixed(1)} MB`
  return `${(bytes / 1073741824).toFixed(2)} GB`
}

/** Light Arabic pluralisation for a file count. */
function filesLabel(n: number): string {
  if (n === 1) return 'ملف واحد'
  if (n === 2) return 'ملفان'
  if (n >= 3 && n <= 10) return `${n} ملفات`
  return `${n} ملف`
}

/** View preference persisted across visits (grid ⟷ list). */
function useViewMode(): [ViewMode, (m: ViewMode) => void] {
  const [view, setView] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'grid'
    return localStorage.getItem('documents.view') === 'list' ? 'list' : 'grid'
  })
  const update = (m: ViewMode) => {
    setView(m)
    if (typeof window !== 'undefined') localStorage.setItem('documents.view', m)
  }
  return [view, update]
}

/** Initials chip — for the uploader (falls back to the client). */
function Avatar({ name }: { name?: string | null }) {
  return (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#16233f]/[0.07] text-[11px] font-bold text-[#1e2f54] ring-1 ring-inset ring-[#16233f]/10">
      {name?.trim().charAt(0) || 'ع'}
    </span>
  )
}

/** Styled native select with a trailing chevron (RTL-safe). */
function FilterSelect({ value, onChange, children }: { value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 max-w-[200px] cursor-pointer appearance-none truncate rounded-lg border border-slate-200 bg-white ps-3.5 pe-9 text-sm text-slate-700 transition-colors hover:border-slate-300 focus:border-[#1e2f54] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
    </div>
  )
}

/** Grid ⟷ list segmented toggle. */
function ViewToggle({ view, onChange }: { view: ViewMode; onChange: (m: ViewMode) => void }) {
  const items: [ViewMode, LucideIcon, string][] = [
    ['grid', LayoutGrid, 'عرض شبكي'],
    ['list', List, 'عرض قائمة'],
  ]
  return (
    <div dir="ltr" className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5">
      {items.map(([mode, Icon, label]) => (
        <button
          key={mode}
          type="button"
          onClick={() => onChange(mode)}
          aria-label={label}
          aria-pressed={view === mode}
          className={cn(
            'grid size-8 place-items-center rounded-md transition-colors',
            view === mode ? 'bg-[#16233f] text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-[#1e2f54]',
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  )
}

function PagerButton({ disabled, onClick, children }: { disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-lg border border-[#e3e8f0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:border-[#cfd6e2] hover:text-[#1e2f54] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** Share-with-client toggle — reused by the file card and the table row. */
function ShareToggle({ doc }: { doc: DocRow }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={doc.is_shared_with_client}
      aria-label="مشاركة مع العميل"
      onClick={() => router.patch(`/documents/${doc.id}/toggle-share`, {}, { preserveScroll: true })}
      dir="ltr"
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors',
        doc.is_shared_with_client ? 'bg-[#16233f]' : 'bg-slate-300',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'block size-4 rounded-full bg-white shadow transition-transform',
          doc.is_shared_with_client ? 'translate-x-4' : 'translate-x-0',
        )}
      />
    </button>
  )
}

/** Download + delete actions — reused by the file card and the table row. */
function RowActions({ doc, onDelete }: { doc: DocRow; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-1">
      <a
        href={`/documents/${doc.id}/download`}
        title="تحميل"
        className="grid size-8 place-items-center rounded-lg text-[#8a94a6] transition-colors hover:bg-[#16233f]/[0.06] hover:text-[#27406f]"
      >
        <Download className="size-4" />
      </a>
      {doc.can_delete && (
        <button
          type="button"
          onClick={onDelete}
          title="حذف"
          className="grid size-8 place-items-center rounded-lg text-[#8a94a6] transition-colors hover:bg-[#fbe7e7] hover:text-[#d24a4a]"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  )
}

/** A case as a folder tile — the primary way into its documents. */
function FolderCard({ folder, onOpen }: { folder: Folder; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white text-right shadow-[0_1px_3px_rgba(22,35,63,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-[#c9a227]/40 hover:shadow-[0_20px_44px_-14px_rgba(22,35,63,0.30)]"
    >
      {/* Gradient folder-tab header with soft glows */}
      <div className="relative h-[70px] overflow-hidden bg-gradient-to-br from-[#16233f] via-[#1e2f54] to-[#27406f] px-4">
        <div className="pointer-events-none absolute -right-8 -top-10 size-28 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.38),transparent_70%)] transition-transform duration-500 group-hover:scale-150" />
        <div className="pointer-events-none absolute -bottom-12 left-6 size-24 rounded-full bg-[radial-gradient(circle,rgba(72,104,168,0.55),transparent_70%)]" />
        <div className="relative flex h-full items-center justify-between">
          <span className="grid size-11 place-items-center rounded-xl bg-white/[0.12] text-[#f0d79a] ring-1 ring-inset ring-white/20 backdrop-blur-sm transition-all duration-300 group-hover:scale-110 group-hover:text-[#f6edd2]">
            <Folder className="size-[22px]" />
          </span>
          <span dir="ltr" className="rounded-lg bg-white/[0.12] px-2 py-1 font-mono text-[11px] font-bold tracking-wide text-white ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            {folder.case_number}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="line-clamp-2 min-h-[38px] text-[14.5px] font-bold leading-snug text-[#1c2434] transition-colors group-hover:text-[#1e2f54]">
          {folder.subject}
        </div>
        {folder.client_name && (
          <div className="mt-1 flex items-center gap-1 text-[12px] text-[#8a94a6]">
            <User className="size-3.5 shrink-0" />
            <span className="truncate">{folder.client_name}</span>
          </div>
        )}

        {/* Metric pills */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#eef2f8] px-2 py-1 text-[11px] font-semibold text-[#3a4a66]">
            <Files className="size-3.5" />
            {filesLabel(folder.file_count)}
          </span>
          <span dir="ltr" className="inline-flex items-center gap-1 rounded-lg bg-[#eef2f8] px-2 py-1 text-[11px] font-semibold text-[#3a4a66]">
            <HardDrive className="size-3.5" />
            {formatBytes(folder.total_size)}
          </span>
          {folder.shared_count > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#e4f6ee] px-2 py-1 text-[11px] font-semibold text-[#1f9d6b]">
              <Share2 className="size-3.5" />
              {folder.shared_count} مشترك
            </span>
          )}
        </div>

        {/* Footer: last upload + animated open CTA */}
        <div className="mt-3.5 flex items-center justify-between border-t border-[#eef1f6] pt-3">
          <span className="inline-flex items-center gap-1 text-[11px] text-[#8a94a6]">
            <Clock className="size-3.5" />
            {fmtDate(folder.last_upload)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#27406f]">
            <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 group-hover:max-w-[80px] group-hover:opacity-100">
              فتح المجلد
            </span>
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f4f6fa] text-[#27406f] transition-colors duration-200 group-hover:bg-[#c9a227] group-hover:text-white">
              <ChevronLeft className="size-3.5" />
            </span>
          </span>
        </div>
      </div>
    </button>
  )
}

/** A case folder as a compact row (list view). */
function FolderRow({ folder, onOpen }: { folder: Folder; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-3 border-b border-[#eef1f6] px-5 py-3 text-right transition-colors last:border-0 hover:bg-[#f9fbfd]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6] text-[#b8902a] ring-1 ring-inset ring-[#c9a227]/20">
        <Folder className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span dir="ltr" className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1e2f54]">
            {folder.case_number}
          </span>
          <span className="truncate text-[14px] font-bold text-[#1c2434]">{folder.subject}</span>
        </div>
        {folder.client_name && <div className="mt-0.5 truncate text-[12px] text-[#8a94a6]">{folder.client_name}</div>}
      </div>
      <div className="hidden items-center gap-4 text-[12px] text-[#5b6677] sm:flex">
        <span className="inline-flex items-center gap-1">
          <Files className="size-3.5 text-[#8a94a6]" />
          {folder.file_count}
        </span>
        <span dir="ltr" className="inline-flex items-center gap-1">
          <HardDrive className="size-3.5 text-[#8a94a6]" />
          {formatBytes(folder.total_size)}
        </span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Clock className="size-3.5 text-[#8a94a6]" />
          {fmtDate(folder.last_upload)}
        </span>
      </div>
      <ChevronLeft className="size-4 shrink-0 text-slate-300 transition-colors group-hover:text-[#c9a227]" />
    </button>
  )
}

/** A single document as a card (grid view, inside a case). */
function FileCard({ doc, canToggle, onDelete }: { doc: DocRow; canToggle: boolean; onDelete: () => void }) {
  const { Icon, tone } = fileMeta(doc.file_type)
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white shadow-[0_1px_3px_rgba(22,35,63,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-[#cfd6e2] hover:shadow-[0_18px_40px_-14px_rgba(22,35,63,0.24)]">
      <div className="flex items-start justify-between gap-2 p-4 pb-0">
        <span className={cn('grid size-12 place-items-center rounded-2xl shadow-sm ring-1 ring-inset ring-black/[0.03] transition-transform duration-300 group-hover:scale-105', tone)}>
          <Icon className="size-[22px]" />
        </span>
        {doc.is_client_upload && <Badge tone={T.info}>رفعه العميل</Badge>}
      </div>

      <div className="flex flex-1 flex-col p-4 pt-3">
        <div className="line-clamp-2 min-h-[38px] text-[14px] font-bold leading-snug text-[#1c2434]" title={doc.name}>
          {doc.name}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[#8a94a6]">
          <span className="rounded-md bg-[#f4f6fa] px-1.5 py-0.5 font-semibold uppercase text-[#5b6677]">{doc.file_type ?? '—'}</span>
          <span dir="ltr">{formatBytes(doc.file_size)}</span>
        </div>

        <div className="mt-3 flex items-center gap-2 text-[11.5px] text-[#8a94a6]">
          <Avatar name={doc.uploader?.name} />
          <span className="truncate">{doc.uploader?.name ?? 'العميل'}</span>
          <span className="ms-auto inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="size-3" />
            {fmtDate(doc.created_at)}
          </span>
        </div>

        <div className="mt-3.5 flex items-center justify-between border-t border-[#eef1f6] pt-3">
          {canToggle ? <ShareToggle doc={doc} /> : <span />}
          <RowActions doc={doc} onDelete={onDelete} />
        </div>
      </div>
    </div>
  )
}

export default function DocumentsIndex({ documents, folders, activeCase, stats, types, filters, can }: Props) {
  const [search, setSearch] = useState(filters.search ?? '')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [view, setView] = useViewMode()

  const inCase = activeCase !== null

  function applyFilter(extra: Record<string, string>) {
    router.get('/documents', { ...filters, ...extra }, { preserveState: true, replace: true })
  }

  /** Enter a case's folder — a fresh visit (resets local search state). */
  function openCase(id: string) {
    router.get('/documents', { case_id: id })
  }

  /** Leave the folder back to the case grid. */
  function backToFolders() {
    setSearch('')
    router.get('/documents', {})
  }

  /** Clear the document filters, keeping the current case when inside one. */
  function clearFilters() {
    setSearch('')
    const base = filters.case_id ? { case_id: filters.case_id } : {}
    router.get('/documents', base, { preserveState: true, replace: true })
  }

  function confirmDelete() {
    if (!deleteId) return
    router.delete(`/documents/${deleteId}`, { preserveScroll: true, onFinish: () => setDeleteId(null) })
  }

  const hasDocFilters = Boolean(filters.search || filters.type || filters.shared)

  return (
    <AppLayout>
      <Head title="المستندات" />
      <PageShell>
        <Breadcrumb
          items={
            activeCase
              ? [{ label: 'الرئيسية', href: '/dashboard' }, { label: 'المستندات', href: '/documents' }, { label: activeCase.case_number }]
              : [{ label: 'الرئيسية', href: '/dashboard' }, { label: 'المستندات' }]
          }
        />

        <PageHead
          icon={<FolderOpen className="size-6" />}
          title="المستندات"
          subtitle="مكتبة مستندات المكتب — جميع الملفات المرفقة بالقضايا في مكان واحد"
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
          {/* Summary stats */}
          <motion.div variants={RISE} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard icon={<Layers className="size-5" />} tone={T.info} label="إجمالي المستندات" value={stats.total} />
            <StatCard icon={<HardDrive className="size-5" />} tone={T.gold} label="الحجم الإجمالي" value={formatBytes(stats.total_size)} />
            <StatCard icon={<Share2 className="size-5" />} tone={T.success} label="مشترك مع العملاء" value={stats.shared} />
            <StatCard icon={<UploadCloud className="size-5" />} tone={T.neutral} label="رفع العملاء" value={stats.client_uploads} />
          </motion.div>

          {/* Filter toolbar */}
          <motion.div variants={RISE} className={cn(CARD, 'flex flex-wrap items-center gap-2.5 p-2.5')}>
            {inCase && (
              <button
                type="button"
                onClick={backToFolders}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e8f0] bg-white px-3 py-2 text-sm font-semibold text-[#5b6677] transition-colors hover:border-[#cfd6e2] hover:text-[#1e2f54]"
              >
                <ArrowRight className="size-4" />
                المجلدات
              </button>
            )}

            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && applyFilter({ search })}
                placeholder={inCase ? 'ابحث باسم المستند...' : 'ابحث عن قضية أو موضوع...'}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm placeholder:text-slate-400 transition-colors focus:border-[#1e2f54] focus:outline-none focus:ring-2 focus:ring-[#1e2f54]/15"
              />
            </div>

            <FilterSelect value={filters.type ?? ''} onChange={(v) => applyFilter({ type: v })}>
              <option value="">كل الأنواع</option>
              {types.map((t) => (
                <option key={t} value={t}>{TYPE_LABELS[t] ?? t.toUpperCase()}</option>
              ))}
            </FilterSelect>

            <FilterSelect value={filters.shared ?? ''} onChange={(v) => applyFilter({ shared: v })}>
              <option value="">كل المصادر</option>
              <option value="shared">مشترك مع العميل</option>
              <option value="client">رفعه العميل</option>
            </FilterSelect>

            <div className="ms-auto flex items-center gap-2.5">
              {hasDocFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700"
                >
                  <X className="size-3.5" />
                  مسح
                </button>
              )}
              <ViewToggle view={view} onChange={setView} />
            </div>
          </motion.div>

          {/* Content — a case's documents when drilled in, otherwise the folder grid */}
          {activeCase ? (
            <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
              {/* Active case header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#e3e8f0] bg-gradient-to-l from-[#f7f9fc] to-white px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#f6edd2] to-[#fbf6e6] text-[#b8902a] ring-1 ring-inset ring-[#c9a227]/20">
                    <FolderOpen className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1e2f54]">
                        {activeCase.case_number}
                      </span>
                      <h3 className="truncate text-[15px] font-bold text-[#1e2f54]">{activeCase.subject}</h3>
                    </div>
                    {activeCase.client_name && <div className="mt-0.5 truncate text-[12px] text-[#8a94a6]">{activeCase.client_name}</div>}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#f4f6fa] px-3 py-1.5 text-xs font-medium text-[#5b6677]">
                  <span dir="ltr" className="font-bold text-[#1e2f54]">{documents.total}</span>
                  ملف
                </span>
              </div>

              {documents.data.length === 0 ? (
                <Empty
                  icon={<FolderOpen className="size-7" />}
                  title="لا توجد مستندات في هذه القضية"
                  description={hasDocFilters ? 'لا توجد نتائج مطابقة لمعايير البحث الحالية.' : 'تُرفع المستندات من داخل صفحة القضية، وستظهر هنا تلقائياً.'}
                />
              ) : view === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {documents.data.map((doc) => (
                    <FileCard key={doc.id} doc={doc} canToggle={can.toggleShare} onDelete={() => setDeleteId(doc.id)} />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead>
                      <tr className="border-b border-[#e3e8f0] bg-[#f7f9fc] text-[12px] text-[#8a94a6]">
                        <th className="px-5 py-3 font-semibold">المستند</th>
                        <th className="px-3 py-3 font-semibold">الحجم</th>
                        <th className="px-3 py-3 font-semibold">رفع بواسطة</th>
                        <th className="px-3 py-3 font-semibold">التاريخ</th>
                        {can.toggleShare && <th className="px-3 py-3 font-semibold">مشاركة العميل</th>}
                        <th className="px-5 py-3 text-left font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {documents.data.map((doc) => {
                        const { Icon, tone } = fileMeta(doc.file_type)
                        return (
                          <tr key={doc.id} className="border-b border-[#eef1f6] transition-colors last:border-0 hover:bg-[#f9fbfd]">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>
                                  <Icon className="size-5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="max-w-[260px] truncate text-[14px] font-bold text-[#1c2434]">{doc.name}</div>
                                  <div className="mt-0.5 flex items-center gap-2">
                                    <span className="text-[11px] font-semibold uppercase text-[#8a94a6]">{doc.file_type ?? '—'}</span>
                                    {doc.is_client_upload && <Badge tone={T.info}>رفعه العميل</Badge>}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 text-[12.5px] text-[#5b6677]" dir="ltr">{formatBytes(doc.file_size)}</td>
                            <td className="px-3 py-3.5">
                              <div className="flex items-center gap-2">
                                <Avatar name={doc.uploader?.name} />
                                <span className="whitespace-nowrap text-[13px] text-[#5b6677]">{doc.uploader?.name ?? 'العميل'}</span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3.5 text-[12.5px] text-[#5b6677]">{fmtDate(doc.created_at)}</td>
                            {can.toggleShare && (
                              <td className="px-3 py-3.5">
                                <ShareToggle doc={doc} />
                              </td>
                            )}
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end">
                                <RowActions doc={doc} onDelete={() => setDeleteId(doc.id)} />
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {documents.last_page > 1 && (
                <div className="flex items-center justify-between border-t border-[#eef1f6] px-5 py-3">
                  <span className="text-[12.5px] text-[#8a94a6]">صفحة {documents.current_page} من {documents.last_page}</span>
                  <div className="flex gap-2">
                    <PagerButton disabled={!documents.prev_page_url} onClick={() => documents.prev_page_url && router.get(documents.prev_page_url, {}, { preserveScroll: true })}>
                      <ChevronRight className="size-4" />
                      السابق
                    </PagerButton>
                    <PagerButton disabled={!documents.next_page_url} onClick={() => documents.next_page_url && router.get(documents.next_page_url, {}, { preserveScroll: true })}>
                      التالي
                      <ChevronLeft className="size-4" />
                    </PagerButton>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
              <CardHead
                icon={<FolderOpen className="size-4" />}
                title="القضايا"
                action={
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f4f6fa] px-3 py-1.5 text-xs font-medium text-[#5b6677]">
                    <span dir="ltr" className="font-bold text-[#1e2f54]">{folders.length}</span>
                    قضية
                  </span>
                }
              />

              {folders.length === 0 ? (
                <Empty
                  icon={<FolderOpen className="size-7" />}
                  title="لا توجد مستندات"
                  description={hasDocFilters ? 'لا توجد قضايا مطابقة لمعايير البحث الحالية.' : 'تُرفع المستندات من داخل صفحة القضية، وستظهر هنا مجمّعة حسب القضية.'}
                />
              ) : view === 'grid' ? (
                <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {folders.map((folder) => (
                    <FolderCard key={folder.id} folder={folder} onOpen={() => openCase(folder.id)} />
                  ))}
                </div>
              ) : (
                <div>
                  {folders.map((folder) => (
                    <FolderRow key={folder.id} folder={folder} onOpen={() => openCase(folder.id)} />
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </motion.div>
      </PageShell>

      {/* Delete confirmation */}
      <Modal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="حذف المستند"
        subtitle="لا يمكن التراجع عن هذا الإجراء"
        size="sm"
        footer={
          <>
            <button type="button" onClick={confirmDelete} className={BTN.danger}>
              <Trash2 className="size-4" />
              حذف نهائي
            </button>
            <button type="button" onClick={() => setDeleteId(null)} className={BTN.ghost}>
              إلغاء
            </button>
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-lg bg-[#fbe7e7] px-4 py-3.5 text-[#d24a4a]">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p className="text-sm leading-relaxed">
            سيتم حذف الملف نهائياً من المكتب والتخزين. لن يتمكّن العميل من الوصول إليه بعد الآن.
          </p>
        </div>
      </Modal>
    </AppLayout>
  )
}
