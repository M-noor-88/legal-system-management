import { useEffect, type FormEvent } from 'react'
import { router, useForm } from '@inertiajs/react'
import { Building2, Landmark, Pencil, Trash2, User as UserIcon, UserPlus, Users } from 'lucide-react'
import { Pill } from '@/Components/dashboard/kit'
import { Dialog } from '@/Components/ui/Dialog'
import { Field, inputClass, selectClass } from '@/Components/form/Field'
import { ListEmpty } from '@/Components/list/PageHead'
import { LIST_TABLE, LIST_TBODY, LIST_TD, LIST_TH, LIST_THEAD } from '@/Components/list/tableStyles'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { btn, ICON_ACTION } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'
import type { CasePartyRow } from '@/types/cases'

export interface PartyFormData {
  name: string
  role: string
  type: string
  phone: string
  lawyer_name: string
  notes: string
  [key: string]: string
}

const EMPTY: PartyFormData = { name: '', role: 'defendant', type: 'individual', phone: '', lawyer_name: '', notes: '' }

function TypeTile({ type }: { type: string }) {
  const company = type === 'company'
  const gov = type === 'government'
  return (
    <span aria-hidden="true" className={cn(
      'grid size-8 shrink-0 place-items-center rounded-lg border [&>svg]:size-4',
      company ? 'border-gold-100 bg-gold-50 text-gold-700' : gov ? 'border-line bg-line-2 text-ink-2' : 'border-navy-100 bg-navy-50 text-navy-700',
    )}>
      {company ? <Building2 /> : gov ? <Landmark /> : <UserIcon />}
    </span>
  )
}

/** The parties table — edit any, delete any but our own client, each by `addParty`. */
export function CasePartiesTab({ caseId, parties, canManage, onAdd, onEdit }: {
  caseId: string
  parties: CasePartyRow[]
  canManage: boolean
  onAdd: () => void
  onEdit: (party: CasePartyRow) => void
}) {
  const roles = useLookup('party_role')
  const types = useLookup('party_type')
  const { confirm, confirmDialog } = useConfirm()

  async function remove(p: CasePartyRow) {
    const ok = await confirm({
      title: `حذف «${p.name}» من الأطراف؟`,
      message: 'يُحذف الطرف من القضية فقط. لا يمكن التراجع.',
      confirmLabel: 'حذف الطرف',
      tone: 'danger',
    })
    if (ok) router.delete(`/cases/${caseId}/parties/${p.id}`, { preserveScroll: true })
  }

  const add = canManage && (
    <button type="button" onClick={onAdd} className={btn('primary', 'sm')}>
      <UserPlus aria-hidden="true" />إضافة طرف
    </button>
  )

  if (parties.length === 0) {
    return <ListEmpty icon={<Users />} title="لا أطراف مسجّلة" actions={add}>يُضاف الموكّل طرفاً تلقائياً عند فتح القضية، ومن هنا الخصوم والخبراء والشهود.</ListEmpty>
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line-2 p-3">
        <span className="text-[12.5px] text-muted">الموكّل يُضاف طرفاً تلقائياً عند فتح القضية</span>
        {add && <span className="ms-auto">{add}</span>}
      </div>
      <div className="overflow-x-auto max-[760px]:overflow-visible">
        <table className={LIST_TABLE}>
          <thead className={LIST_THEAD}>
            <tr>
              <th scope="col" className={LIST_TH}>الطرف</th>
              <th scope="col" className={LIST_TH}>الصفة</th>
              <th scope="col" className={LIST_TH}>الهاتف</th>
              <th scope="col" className={LIST_TH}>محامي الطرف</th>
              <th scope="col" className={LIST_TH}>ملاحظة</th>
              <th scope="col" className={LIST_TH}><span className="sr-only">إجراءات</span></th>
            </tr>
          </thead>
          <tbody className={LIST_TBODY}>
            {parties.map((p) => (
              <tr key={p.id} className="group/row max-[760px]:block max-[760px]:border-b max-[760px]:border-line-2 max-[760px]:px-3.5 max-[760px]:py-3 max-[760px]:last:border-b-0">
                <td data-l="الطرف" className={LIST_TD}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TypeTile type={p.type} />
                    <div className="min-w-0">
                      <span className="block truncate font-bold text-ink">{p.name}</span>
                      <span className="text-[12px] text-subtle">
                        {types.label(p.type)}
                        {p.isClient && <> · <b className="text-gold-700">موكّلنا</b></>}
                      </span>
                    </div>
                  </div>
                </td>
                <td data-l="الصفة" className={LIST_TD}>
                  <Pill tone={p.isClient ? 'gold' : 'neutral'} dot={false}>{roles.label(p.role)}</Pill>
                </td>
                <td data-l="الهاتف" className={LIST_TD}>
                  {p.phone ? <span dir="ltr" className="inline-block tabular-nums">{p.phone}</span> : <span className="text-subtle">—</span>}
                </td>
                <td data-l="محامي الطرف" className={LIST_TD}>{p.lawyer_name ?? <span className="text-subtle">—</span>}</td>
                <td data-l="ملاحظة" className={cn(LIST_TD, 'max-w-[240px] text-muted')}>{p.notes ?? '—'}</td>
                <td className={LIST_TD}>
                  {canManage && (
                    <div className="flex justify-end gap-1 max-[760px]:justify-start">
                      <button type="button" onClick={() => onEdit(p)} aria-label={`تعديل الطرف ${p.name}`} className={ICON_ACTION}>
                        <Pencil className="size-4" aria-hidden="true" />
                      </button>
                      {!p.isClient && (
                        <button type="button" onClick={() => void remove(p)} aria-label={`حذف الطرف ${p.name}`} className={cn(ICON_ACTION, 'hover:border-transparent hover:bg-danger-soft hover:text-danger')}>
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {confirmDialog}
    </>
  )
}

/**
 * Add or correct a party (LIT-14) — the one dialog for both, with the note
 * field the table always had and no form ever filled.
 */
export function PartyDialog({ caseId, party, open, onClose }: {
  caseId: string
  /** null = a new party. */
  party: CasePartyRow | null
  open: boolean
  onClose: () => void
}) {
  const roles = useLookup('party_role')
  const types = useLookup('party_type')
  const form = useForm<PartyFormData>(EMPTY)
  const { data, setData, errors, processing } = form

  // Each opening starts from the party being edited, or blank.
  useEffect(() => {
    if (!open) return
    form.clearErrors?.()
    setData(party ? {
      name: party.name, role: party.role, type: party.type, phone: party.phone ?? '',
      lawyer_name: party.lawyer_name ?? '', notes: party.notes ?? '',
    } : EMPTY)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, party?.id])

  function submit(e: FormEvent) {
    e.preventDefault()
    const options = { preserveScroll: true, onSuccess: () => onClose() }
    if (party) form.put(`/cases/${caseId}/parties/${party.id}`, options)
    else form.post(`/cases/${caseId}/parties`, options)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={party ? <Pencil /> : <UserPlus />}
      title={party ? `تعديل الطرف «${party.name}»` : 'إضافة طرف'}
      description={party ? 'تصحيح الاسم أو الصفة أو بيانات التواصل.' : 'خصم إضافي، خبير، شاهد، أو جهة مُدخلة.'}
      footer={(
        <>
          <button type="submit" form="party-form" disabled={processing} className={btn('primary')}>
            {party ? 'حفظ التعديل' : 'إضافة الطرف'}
          </button>
          <button type="button" onClick={onClose} className={btn('ghost')}>إلغاء</button>
        </>
      )}
    >
      <form id="party-form" onSubmit={submit} noValidate className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[480px]:grid-cols-2">
        <Field id="pt-name" label="الاسم" required error={errors.name} className="min-[480px]:col-span-2">
          {(a) => <input {...a} className={inputClass(Boolean(errors.name))} value={data.name} onChange={(e) => setData('name', e.target.value)} maxLength={150} />}
        </Field>
        <Field id="pt-role" label="الصفة" required error={errors.role}>
          {(a) => (
            <select {...a} className={selectClass(Boolean(errors.role))} value={data.role} onChange={(e) => setData('role', e.target.value)}>
              {roles.options.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          )}
        </Field>
        <Field id="pt-type" label="النوع" error={errors.type}>
          {(a) => (
            <select {...a} className={selectClass(Boolean(errors.type))} value={data.type} onChange={(e) => setData('type', e.target.value)}>
              {types.options.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          )}
        </Field>
        <Field id="pt-phone" label="الهاتف" error={errors.phone} hint="10 أرقام، مثال: 0501234567">
          {(a) => <input {...a} dir="ltr" inputMode="numeric" className={inputClass(Boolean(errors.phone), true)} value={data.phone} onChange={(e) => setData('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="05XXXXXXXX" />}
        </Field>
        <Field id="pt-lawyer" label="محامي الطرف" error={errors.lawyer_name}>
          {(a) => <input {...a} className={inputClass(Boolean(errors.lawyer_name))} value={data.lawyer_name} onChange={(e) => setData('lawyer_name', e.target.value)} maxLength={150} />}
        </Field>
        <Field id="pt-notes" label="ملاحظة" optional error={errors.notes} className="min-[480px]:col-span-2">
          {(a) => <input {...a} className={inputClass(Boolean(errors.notes))} value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="مثال: الخبير المنتدب من الدائرة" />}
        </Field>
      </form>
    </Dialog>
  )
}
