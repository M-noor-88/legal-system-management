import { Link, useForm } from '@inertiajs/react'
import { Copy, Loader2, Lock, Save, Users } from 'lucide-react'
import { Field, inputClass, selectClass, textareaClass } from '@/Components/form/Field'
import { FormSection } from '@/Components/form/FormSection'
import { FormBar } from '@/Components/form/FormBar'
import { PermissionMatrix, type CatalogGroup, type Grants } from '@/Components/domain/PermissionMatrix'
import { btn } from '@/Components/ui/buttonStyles'
import { countNoun } from '@/lib/format'

export interface RoleFormData {
  key: string
  label: string
  description: string
  permissions: Grants
}

export interface RoleTemplate {
  id: number
  label: string
  grants: Grants
}

const ACCOUNTS = { one: 'حساب واحد', two: 'حسابين', few: 'حسابات', many: 'حساباً' }

/**
 * The one role form. Create asks for the immutable key and may start from an
 * existing role's grants; edit shows the key locked and states how many
 * accounts the save reaches — a matrix change applies to every one of them on
 * their next request.
 */
export function RoleForm({ mode, initial, catalog, action, isSuper = false, roleKey, usersCount, templates = [] }: {
  mode: 'create' | 'edit'
  initial: RoleFormData
  catalog: CatalogGroup[]
  action: string
  isSuper?: boolean
  roleKey?: string
  usersCount?: number
  templates?: RoleTemplate[]
}) {
  const { data, setData, post, put, processing, errors } = useForm<RoleFormData>(initial)
  const create = mode === 'create'

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (create) post(action)
    else put(action)
  }

  function startFrom(id: string) {
    const template = templates.find((t) => String(t.id) === id)
    if (template) setData('permissions', { ...template.grants })
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <FormSection n={1} id="r-identity-h" title="بيانات الدور" description={create ? 'المعرّف لا يتغيّر بعد الإنشاء' : 'المعرّف ثابت لا يتغيّر'}>
        <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 min-[700px]:grid-cols-2">
          {create ? (
            <Field id="r-key" label="المعرّف (بالإنجليزية)" required error={errors.key} hint="أحرف إنجليزية صغيرة وأرقام وشرطة سفلية، ويبدأ بحرف.">
              {(a) => <input {...a} dir="ltr" autoComplete="off" spellCheck={false} className={inputClass(Boolean(errors.key), true)} value={data.key} onChange={(e) => setData('key', e.target.value)} placeholder="paralegal" />}
            </Field>
          ) : (
            <div className="flex min-w-0 flex-col gap-[5px]">
              <span className="text-[12.5px] font-bold text-ink-2">المعرّف</span>
              <span className="flex h-10 items-center gap-2 rounded-[9px] border border-line-2 bg-surface-2 px-3 text-[13.5px] text-muted">
                <Lock className="size-3.5 text-faint" aria-hidden="true" />
                <span dir="ltr" className="font-mono">{roleKey}</span>
              </span>
            </div>
          )}
          <Field id="r-label" label="اسم الدور" required error={errors.label}>
            {(a) => <input {...a} className={inputClass(Boolean(errors.label))} value={data.label} onChange={(e) => setData('label', e.target.value)} />}
          </Field>
          <Field id="r-description" label="الوصف" optional error={errors.description} className="min-[700px]:col-span-2">
            {(a) => <textarea {...a} rows={2} className={textareaClass(Boolean(errors.description))} value={data.description} onChange={(e) => setData('description', e.target.value)} />}
          </Field>
        </div>
      </FormSection>

      <FormSection
        n={2}
        id="r-matrix-h"
        title="الصلاحيات"
        description={isSuper ? 'هذا الدور يملك جميع الصلاحيات دائماً ولا يمكن تعديلها.' : 'اختر ما يستطيع هذا الدور فعله، ونطاق كل صلاحية.'}
      >
        {create && templates.length > 0 && (
          <Field id="r-template" label="ابدأ من دور قائم" optional hint="ينسخ صلاحياته ونطاقاتها إلى المصفوفة، ثم تعدّلها كما تشاء.">
            {(a) => (
              <div className="flex max-w-md items-center gap-2">
                <Copy className="size-4 shrink-0 text-faint" aria-hidden="true" />
                <select {...a} defaultValue="" className={selectClass(false)} onChange={(e) => startFrom(e.target.value)}>
                  <option value="">— بلا نسخ —</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
            )}
          </Field>
        )}

        {errors.permissions && <p role="alert" className="text-[12px] font-semibold text-danger">{errors.permissions}</p>}

        <PermissionMatrix catalog={catalog} grants={data.permissions} disabled={isSuper} onChange={(g) => setData('permissions', g)} />
      </FormSection>

      <FormBar>
        <button type="submit" disabled={processing} className={btn('primary')}>
          {processing ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
          {create ? 'إنشاء الدور' : 'حفظ التغييرات'}
        </button>
        <Link href="/roles" className={btn('ghost')}>إلغاء</Link>
        {!create && usersCount !== undefined && (
          <span className="ms-auto flex items-center gap-1.5 text-[12.5px] text-subtle">
            <Users className="size-3.5" aria-hidden="true" />
            {usersCount > 0
              ? <>يسري الحفظ على <b className="text-ink-2">{countNoun(usersCount, ACCOUNTS)}</b> من طلبهم التالي.</>
              : 'لا حسابات على هذا الدور بعد.'}
          </span>
        )}
      </FormBar>
    </form>
  )
}
