import { Head, useForm, router } from '@inertiajs/react'
import { Database, Plus, Pencil, Trash2, Lock, Check, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { motion } from 'framer-motion'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { PageHeader } from '@/Components/shared/PageHeader'
import { Button } from '@/Components/ui/Button'
import { Card } from '@/Components/ui/Card'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Input } from '@/Components/ui/FormField'
import { cn } from '@/lib/utils'
import { toneClass } from '@/lib/lookups'
import type { PageProps } from '@/types/inertia'

interface Row {
  id: number
  key: string
  label: string
  color: string | null
  sort_order: number
  is_active: boolean
  is_system: boolean
  in_use: boolean
}

interface Group {
  group: string
  label: string
  structural: boolean
  rows: Row[]
}

interface Category {
  category: string
  label: string
  groups: Group[]
}

interface Props extends PageProps {
  categories: Category[]
  colors: string[]
}

function Swatch({ token, selected, onClick }: { token: string | null; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'grid size-8 place-items-center rounded-lg ring-1 ring-inset transition-all',
        token ? toneClass(token) : 'bg-white text-slate-400',
        selected ? 'ring-2 ring-[#1e2f54] ring-offset-1' : 'ring-slate-200',
      )}
      aria-label={token ?? 'بدون لون'}
    >
      {selected && <Check className="size-4" />}
      {!token && !selected && <span className="text-[10px]">—</span>}
    </button>
  )
}

export default function LookupsIndex({ categories, colors }: Props) {
  const allGroups = categories.flatMap((c) => c.groups)
  const [active, setActive] = useState(allGroups[0]?.group ?? '')
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Row | null>(null)
  const [deleting, setDeleting] = useState<Row | null>(null)

  const current = allGroups.find((g) => g.group === active) ?? allGroups[0]

  const addForm  = useForm<{ group: string; key: string; label: string; color: string; sort_order: number }>({
    group: '', key: '', label: '', color: '', sort_order: 0,
  })
  const editForm = useForm<{ label: string; color: string; sort_order: number; is_active: boolean }>({
    label: '', color: '', sort_order: 0, is_active: true,
  })

  function openAdd() {
    if (!current) return
    addForm.clearErrors()
    addForm.setData({ group: current.group, key: '', label: '', color: '', sort_order: current.rows.length })
    setAdding(true)
  }
  function submitAdd(e: React.FormEvent) {
    e.preventDefault()
    addForm.post('/master-data', { preserveScroll: true, onSuccess: () => { setAdding(false); addForm.reset() } })
  }

  function openEdit(row: Row) {
    editForm.clearErrors()
    editForm.setData({ label: row.label, color: row.color ?? '', sort_order: row.sort_order, is_active: row.is_active })
    setEditing(row)
  }
  function submitEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editing) return
    editForm.put(`/master-data/${editing.id}`, { preserveScroll: true, onSuccess: () => setEditing(null) })
  }

  function confirmDelete() {
    if (!deleting) return
    router.delete(`/master-data/${deleting.id}`, { preserveScroll: true, onSuccess: () => setDeleting(null) })
  }

  const ColorPicker = ({ value, onPick }: { value: string; onPick: (c: string) => void }) => (
    <div className="flex flex-wrap gap-2">
      <Swatch token={null} selected={value === ''} onClick={() => onPick('')} />
      {colors.map((c) => (
        <Swatch key={c} token={c} selected={value === c} onClick={() => onPick(c)} />
      ))}
    </div>
  )

  return (
    <AppLayout>
      <Head title="البيانات الرئيسية" />
      <PageWrapper>
        <PageHeader
          title="البيانات الرئيسية"
          subtitle="إدارة القوائم والتصنيفات القابلة للتعديل عبر النظام"
          icon={<Database className="size-5" />}
        />

        <div className="grid grid-cols-1 gap-5 p-6 lg:grid-cols-[280px_1fr]">
          {/* ── Categorised navigation ── */}
          <nav className="space-y-4">
            {categories.map((cat) => (
              <div key={cat.category}>
                <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{cat.label}</div>
                <div className="space-y-1">
                  {cat.groups.map((g) => {
                    const isActive = g.group === active
                    return (
                      <button
                        key={g.group}
                        onClick={() => setActive(g.group)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
                          isActive ? 'bg-[#1e2f54] font-semibold text-white' : 'text-slate-600 hover:bg-slate-100',
                        )}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {g.structural && <Lock className={cn('size-3 shrink-0', isActive ? 'text-white/70' : 'text-slate-400')} />}
                          <span className="truncate">{g.label}</span>
                        </span>
                        <span className={cn('rounded-full px-1.5 text-[11px] tabular-nums', isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-500')}>
                          {g.rows.length}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* ── Selected group table ── */}
          <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-800">{current?.label}</h3>
                  {current?.structural && (
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#b8902a]">
                      <ShieldAlert className="size-3" />
                      قيم مرتبطة بمنطق النظام — يمكن تعديل المسمّيات فقط
                    </p>
                  )}
                </div>
                {current && !current.structural && (
                  <Button size="sm" onClick={openAdd}>
                    <Plus className="size-4" />
                    قيمة جديدة
                  </Button>
                )}
              </div>

              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    {['التسمية', 'المُعرّف', 'الترتيب', 'الحالة', ''].map((h) => (
                      <th key={h} className="px-4 py-3 text-right text-xs font-semibold text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {current?.rows.map((row) => (
                    <tr key={row.id} className={cn('transition-colors hover:bg-slate-50/60', !row.is_active && 'opacity-60')}>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', toneClass(row.color))}>
                          {row.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5"><span dir="ltr" className="font-mono text-xs text-slate-500">{row.key}</span></td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">{row.sort_order}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.is_active
                            ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">مفعّلة</span>
                            : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">معطّلة</span>}
                          {row.is_system && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#f6edd2] px-2 py-0.5 text-[11px] font-medium text-[#b8902a]">
                              <Lock className="size-3" /> نظامية
                            </span>
                          )}
                          {row.in_use && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">مستخدمة</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEdit(row)} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#1e2f54]" title="تعديل">
                            <Pencil className="size-4" />
                          </button>
                          <button
                            onClick={() => setDeleting(row)}
                            disabled={row.is_system || row.in_use || current?.structural}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors enabled:hover:bg-rose-50 enabled:hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-30"
                            title={row.is_system ? 'قيمة نظامية — لا تُحذف' : row.in_use ? 'مستخدمة في سجلات — لا تُحذف' : 'حذف'}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </motion.div>
        </div>
      </PageWrapper>

      {/* Add */}
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="إضافة قيمة جديدة"
        subtitle={current?.label}
        footer={<><Button onClick={submitAdd} isLoading={addForm.processing}>إضافة</Button><Button variant="secondary" onClick={() => setAdding(false)}>إلغاء</Button></>}
      >
        <form onSubmit={submitAdd} className="space-y-4">
          <FormField label="التسمية (بالعربية)" required error={addForm.errors.label}>
            <Input value={addForm.data.label} onChange={(e) => addForm.setData('label', e.target.value)} placeholder="مثال: تحكيم" error={!!addForm.errors.label} />
          </FormField>
          <FormField label="المُعرّف (بالإنجليزية)" required error={addForm.errors.key} helper="حروف إنجليزية صغيرة وأرقام وشرطة سفلية — يُخزَّن في السجلات ولا يتغيّر لاحقاً">
            <Input value={addForm.data.key} onChange={(e) => addForm.setData('key', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} placeholder="arbitration" dir="ltr" error={!!addForm.errors.key} />
          </FormField>
          <FormField label="اللون">
            <ColorPicker value={addForm.data.color} onPick={(c) => addForm.setData('color', c)} />
          </FormField>
        </form>
      </Modal>

      {/* Edit */}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="تعديل القيمة"
        subtitle={editing ? editing.key : undefined}
        footer={<><Button onClick={submitEdit} isLoading={editForm.processing}>حفظ</Button><Button variant="secondary" onClick={() => setEditing(null)}>إلغاء</Button></>}
      >
        <form onSubmit={submitEdit} className="space-y-4">
          <FormField label="التسمية (بالعربية)" required error={editForm.errors.label}>
            <Input value={editForm.data.label} onChange={(e) => editForm.setData('label', e.target.value)} error={!!editForm.errors.label} />
          </FormField>
          <FormField label="اللون">
            <ColorPicker value={editForm.data.color} onPick={(c) => editForm.setData('color', c)} />
          </FormField>
          <FormField label="الترتيب" error={editForm.errors.sort_order}>
            <Input type="number" min={0} value={editForm.data.sort_order} onChange={(e) => editForm.setData('sort_order', Number(e.target.value))} dir="ltr" className="max-w-[120px]" />
          </FormField>
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
            <div>
              <div className="text-sm font-semibold text-slate-700">مفعّلة</div>
              <div className="text-xs text-slate-500">القيم المعطّلة لا تظهر في القوائم عند إنشاء سجلات جديدة</div>
            </div>
            <button
              type="button" role="switch" aria-checked={editForm.data.is_active} dir="ltr"
              onClick={() => editForm.setData('is_active', !editForm.data.is_active)}
              className={cn('relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors', editForm.data.is_active ? 'bg-[#111d3c]' : 'bg-slate-300')}
            >
              <span aria-hidden="true" className={cn('block h-5 w-5 rounded-full bg-white shadow-md transition-transform', editForm.data.is_active ? 'translate-x-5' : 'translate-x-0')} />
            </button>
          </label>
        </form>
      </Modal>

      {/* Delete */}
      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="تأكيد الحذف"
        subtitle="لا يمكن التراجع عن هذا الإجراء"
        footer={<><Button variant="danger" onClick={confirmDelete}>حذف</Button><Button variant="secondary" onClick={() => setDeleting(null)}>إلغاء</Button></>}
      >
        <p className="text-sm text-slate-600">هل أنت متأكد من حذف «{deleting?.label}»؟</p>
      </Modal>
    </AppLayout>
  )
}
