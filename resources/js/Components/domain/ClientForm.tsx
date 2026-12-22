import { useState, type FormEvent } from 'react'
import { Link, useForm } from '@inertiajs/react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Building2, Check, Copy, Eye, Globe, Info, KeyRound, Mail, Phone, Save, Scale, User,
} from 'lucide-react'
import { FormSection, FieldGrid } from '@/Components/form/FormSection'
import { Field, GroupLabel, inputClass, selectClass, textareaClass } from '@/Components/form/Field'
import { ChoiceCards } from '@/Components/form/ChoiceCards'
import { Segmented } from '@/Components/form/Segmented'
import { Switch } from '@/Components/form/Switch'
import { FormBar, FormLayout, PreviewAside } from '@/Components/form/FormBar'
import { Card, CardHead } from '@/Components/dashboard/kit'
import { btn } from '@/Components/ui/buttonStyles'
import { notify } from '@/lib/notify'
import { countNoun } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PASSWORD_HINT, meetsPasswordPolicy } from '@/Components/account/passwordPolicy'

export interface ClientFormData {
  type:              'individual' | 'company'
  name:              string
  national_id:       string
  company_name:      string
  commercial_reg:    string
  tax_number:        string
  authorized_person: string
  phone:             string
  email:             string
  city:              string
  status:            string
  portal_active:     boolean
  portal_password:   string
  /** The server's `confirmed` rule (SEC-15); «توليد» fills both. */
  portal_password_confirmation: string
  notes:             string
}

/** The fields that belong to one kind of client only — never sent for the other (LIT-12). */
const COMPANY_ONLY = ['company_name', 'commercial_reg', 'tax_number', 'authorized_person'] as const
const INDIVIDUAL_ONLY = ['national_id'] as const

/** What actually goes to the server: the other kind's fields removed. */
export function clientPayload(data: ClientFormData, then?: 'case'): Record<string, unknown> {
  const drop: readonly string[] = data.type === 'company' ? INDIVIDUAL_ONLY : COMPANY_ONLY
  const payload: Record<string, unknown> = Object.fromEntries(Object.entries(data).filter(([k]) => !drop.includes(k)))
  if (then) payload.then = then
  return payload
}

/* The server's own rules, mirrored for the live checklist — the server stays authoritative. */
const NATIONAL_ID = /^[12]\d{9}$/
const TAX_NUMBER = /^\d{15}$/
const PHONE = /^\+?\d{9,15}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DIGITS = { one: 'رقماً واحداً', two: 'رقمين', few: 'أرقام', many: 'رقماً' }

const STATUS_OPTIONS = [
  { value: 'active', label: 'نشط' },
  { value: 'inactive', label: 'غير نشط' },
  { value: 'suspended', label: 'موقوف' },
]

/* ── Portal password ─────────────────────────────────────────────────────── */

const PW_ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%'

/**
 * 12 characters from crypto.getRandomValues — never Math.random. Drawn again
 * until it holds a letter and a digit, so the server's policy
 * (`Password::defaults()`) never refuses a password this button made.
 */
function generatePassword(): string {
  const bytes = new Uint32Array(12)
  let pw = ''
  do {
    crypto.getRandomValues(bytes)
    pw = Array.from(bytes, (n) => PW_ALPHABET[n % PW_ALPHABET.length]).join('')
  } while (!meetsPasswordPolicy(pw))
  return pw
}

/** 0–4, advisory only and never leaves the browser; the server rule is `Password::defaults()` (10+). */
export function passwordStrength(pw: string): 0 | 1 | 2 | 3 | 4 {
  if (!pw) return 0
  if (pw.length < 10) return 1
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length
  if (pw.length >= 10 && classes >= 4) return 4
  if (classes >= 3) return 3
  return 2
}

const STRENGTH_LABEL = ['', 'قصيرة جداً', 'ضعيفة', 'جيدة', 'قوية']

/* ── The form ────────────────────────────────────────────────────────────── */

/**
 * The one client form, for create and edit. Create and edit differ only in the
 * verb, the URL and whether the portal password is required; everything else —
 * the sections, the live preview, the checklist — is this component.
 */
export function ClientForm({ mode, initial, cities, action, cancelHref, canOpenCase = false }: {
  mode: 'create' | 'edit'
  initial: ClientFormData
  cities: { value: string; name: string }[]
  /** `/clients` (POST) or `/clients/{id}` (PUT). */
  action: string
  cancelHref: string
  /** «حفظ وفتح قضية له» — offered on create to a user who may open a case. */
  canOpenCase?: boolean
}) {
  const form = useForm<ClientFormData>(initial)
  const { data, setData, errors, processing } = form
  const company = data.type === 'company'
  const [sameAsSigner, setSameAsSigner] = useState(
    () => initial.type === 'company' && initial.name !== '' && initial.name === initial.authorized_person,
  )
  const [justGenerated, setJustGenerated] = useState(false)

  const cityName = cities.find((c) => c.value === data.city)?.name
  const strength = passwordStrength(data.portal_password)
  const passwordRequired = mode === 'create'

  function submit(e: FormEvent, then?: 'case') {
    e.preventDefault()
    form.transform((d) => clientPayload(d, then) as unknown as ClientFormData)
    if (mode === 'create') form.post(action)
    else form.put(action)
  }

  function setSigner(value: string) {
    setData((d) => ({ ...d, authorized_person: value, name: sameAsSigner ? value : d.name }))
  }

  function toggleSame(checked: boolean) {
    setSameAsSigner(checked)
    if (checked) setData('name', data.authorized_person)
  }

  function applyGenerated() {
    const pw = generatePassword()
    setData((d) => ({ ...d, portal_password: pw, portal_password_confirmation: pw }))
    setJustGenerated(true)
    window.setTimeout(() => setJustGenerated(false), 1500)
    notify.info('وُلّدت كلمة مرور جديدة')
  }

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(data.portal_password)
      notify.success('نُسخت كلمة المرور')
    } catch {
      notify.error('تعذّر النسخ — حدّد كلمة المرور وانسخها يدوياً')
    }
  }

  /* Live format problems — shown as soon as a value is typed, like the server would. */
  const taxDigits = data.tax_number.replace(/\D/g, '').length
  const taxError = errors.tax_number
    ?? (data.tax_number && !TAX_NUMBER.test(data.tax_number) ? `الرقم الضريبي 15 رقماً — أُدخل ${countNoun(taxDigits, DIGITS)}.` : undefined)
  const nidError = errors.national_id
    ?? (data.national_id && !NATIONAL_ID.test(data.national_id) ? 'رقم الهوية 10 أرقام يبدأ بـ1 أو 2.' : undefined)

  const checklist = [
    { key: 'type', label: 'نوع العميل', done: true },
    ...(company
      ? [
          { key: 'company_name', label: 'الاسم التجاري', done: data.company_name.trim() !== '' },
          { key: 'tax_number', label: 'الرقم الضريبي (15 رقماً)', done: TAX_NUMBER.test(data.tax_number), bad: Boolean(taxError) },
          { key: 'name', label: 'اسم المسؤول لدى الشركة', done: data.name.trim() !== '' },
        ]
      : [
          { key: 'name', label: 'الاسم الكامل ورقم الهوية', done: data.name.trim() !== '' && NATIONAL_ID.test(data.national_id), bad: Boolean(nidError) },
        ]),
    { key: 'phone', label: 'الجوال', done: PHONE.test(data.phone), bad: Boolean(errors.phone) },
    { key: 'email', label: 'البريد الإلكتروني', done: EMAIL.test(data.email), bad: Boolean(errors.email) },
    { key: 'city', label: 'المدينة', done: data.city !== '', bad: Boolean(errors.city) },
    ...(data.portal_active && passwordRequired
      ? [{
          key: 'portal_password',
          label: 'كلمة مرور البوابة وتأكيدها',
          done: meetsPasswordPolicy(data.portal_password) && data.portal_password === data.portal_password_confirmation,
          bad: Boolean(errors.portal_password),
        }]
      : []),
  ]

  const previewName = company ? data.company_name.trim() : data.name.trim()
  const previewRows: [label: string, value: string, ltr: boolean][] = [
    ...(company
      ? [['السجل التجاري', data.commercial_reg, true], ['المفوَّض بالتوقيع', data.authorized_person, false]] as [string, string, boolean][]
      : [['الهوية', data.national_id, true]] as [string, string, boolean][]),
    ['الجوال', data.phone, true],
    ['البريد', data.email, true],
  ]

  return (
    <form onSubmit={(e) => submit(e)} noValidate>
      <FormLayout>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <FormSection n={1} id="f-type" title="نوع العميل" description="يحدّد الحقول المطلوبة: الهوية للفرد، والسجل التجاري والرقم الضريبي للشركة.">
            <ChoiceCards<'individual' | 'company'>
              label="نوع العميل"
              value={data.type}
              onChange={(v) => setData('type', v)}
              choices={[
                { value: 'individual', title: 'فرد', description: 'شخص طبيعي يُعرَّف برقم الهوية الوطنية أو الإقامة', icon: <User />, tone: 'navy' },
                { value: 'company', title: 'شركة أو منشأة', description: 'تُعرَّف بالسجل التجاري، ورقمها الضريبي يُطبع على الفواتير', icon: <Building2 />, tone: 'gold' },
              ]}
            />
          </FormSection>

          <FormSection
            n={2}
            id="f-identity"
            title="الهوية النظامية"
            description={company ? 'بيانات المنشأة كما في السجل التجاري.' : 'بيانات الهوية كما في الهوية الوطنية أو الإقامة.'}
          >
            {company ? (
              <FieldGrid>
                <Field id="c-company" label="الاسم التجاري" required error={errors.company_name} hint="يظهر عنواناً لملف العميل وفي القوائم والفواتير." className="col-span-full">
                  {(a) => <input {...a} className={inputClass(Boolean(errors.company_name))} value={data.company_name} onChange={(e) => setData('company_name', e.target.value)} placeholder="الاسم الرسمي المسجّل في السجل التجاري" />}
                </Field>
                <Field id="c-cr" label="السجل التجاري" error={errors.commercial_reg} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} dir="ltr" inputMode="numeric" className={inputClass(Boolean(errors.commercial_reg), true)} value={data.commercial_reg} onChange={(e) => setData('commercial_reg', e.target.value)} placeholder="10 أرقام" />}
                </Field>
                <Field id="c-vat" label="الرقم الضريبي" required error={taxError} hint={taxError ? undefined : '15 رقماً — يُطبع على الفواتير الضريبية.'} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} dir="ltr" inputMode="numeric" maxLength={15} className={inputClass(Boolean(taxError), true)} value={data.tax_number} onChange={(e) => setData('tax_number', e.target.value.replace(/\s/g, ''))} placeholder="3XXXXXXXXXXXXX3" />}
                </Field>
                <Field id="c-sign" label="المفوَّض بالتوقيع" error={errors.authorized_person} hint="الشخص المخوّل بالتوقيع — غير «الممثلين» الذين يُتعامل معهم يومياً." className="min-[560px]:col-span-2">
                  {(a) => <input {...a} className={inputClass(Boolean(errors.authorized_person))} value={data.authorized_person} onChange={(e) => setSigner(e.target.value)} placeholder="كما في السجل التجاري" />}
                </Field>
                <div className="flex min-w-0 flex-col gap-[5px] min-[560px]:col-span-2">
                  <Field id="c-contact" label="اسم المسؤول لدى الشركة" required error={errors.name}>
                    {(a) => <input {...a} readOnly={sameAsSigner} className={cn(inputClass(Boolean(errors.name)), sameAsSigner && 'bg-surface-2 text-muted')} value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="من يخاطبه المكتب باسم الشركة" />}
                  </Field>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-subtle">
                    <input type="checkbox" checked={sameAsSigner} onChange={(e) => toggleSame(e.target.checked)} className="size-[15px] accent-navy-800" />
                    هو نفسه المفوَّض بالتوقيع
                  </label>
                </div>
              </FieldGrid>
            ) : (
              <FieldGrid>
                <Field id="c-name" label="الاسم الكامل" required error={errors.name} className="min-[560px]:col-span-2">
                  {(a) => <input {...a} className={inputClass(Boolean(errors.name))} value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="الاسم الرباعي كما في الهوية" />}
                </Field>
                <Field id="c-nid" label="رقم الهوية الوطنية / الإقامة" required error={nidError} hint="10 أرقام: تبدأ بـ1 للمواطن و2 للمقيم." className="min-[560px]:col-span-2">
                  {(a) => <input {...a} dir="ltr" inputMode="numeric" maxLength={10} className={inputClass(Boolean(nidError), true)} value={data.national_id} onChange={(e) => setData('national_id', e.target.value.replace(/\s/g, ''))} placeholder="1XXXXXXXXX" />}
                </Field>
              </FieldGrid>
            )}
          </FormSection>

          <FormSection n={3} id="f-contact" title="التواصل والحالة" description="الجوال والبريد يُستخدمان للتذكيرات وللدخول إلى البوابة.">
            <FieldGrid>
              <Field id="c-phone" label="الجوال" required error={errors.phone} hint={<>أرقام فقط، يقبل <span dir="ltr" className="inline-block">+966</span> في البداية.</>}>
                {(a) => (
                  <div className="relative">
                    <Phone aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <input {...a} type="tel" dir="ltr" inputMode="tel" className={cn(inputClass(Boolean(errors.phone), true), 'pr-9')} value={data.phone} onChange={(e) => setData('phone', e.target.value.replace(/[\s-]/g, ''))} placeholder="0501234567" />
                  </div>
                )}
              </Field>
              <Field id="c-mail" label="البريد الإلكتروني" required error={errors.email} className="min-[560px]:col-span-2 min-[900px]:col-span-2">
                {(a) => (
                  <div className="relative">
                    <Mail aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <input {...a} type="email" dir="ltr" className={cn(inputClass(Boolean(errors.email), true), 'pr-9')} value={data.email} onChange={(e) => setData('email', e.target.value.trim())} placeholder="name@company.sa" />
                  </div>
                )}
              </Field>
              <Field id="c-city" label="المدينة" required error={errors.city}>
                {(a) => (
                  <select {...a} className={selectClass(Boolean(errors.city))} value={data.city} onChange={(e) => setData('city', e.target.value)}>
                    <option value="">اختر المدينة</option>
                    {cities.map((c) => <option key={c.value} value={c.value}>{c.name}</option>)}
                  </select>
                )}
              </Field>
              <div className="col-span-full flex min-w-0 flex-col gap-[5px]">
                <GroupLabel id="c-status-l">حالة العميل</GroupLabel>
                <Segmented labelledBy="c-status-l" value={data.status} onChange={(v) => setData('status', v)} options={STATUS_OPTIONS} />
                <span className="text-[12px] text-subtle">«موقوف» يمنع دخول البوابة حتى لو كانت مفعّلة.</span>
                {errors.status && <span className="text-[12px] font-semibold text-danger">{errors.status}</span>}
              </div>
            </FieldGrid>
          </FormSection>

          <FormSection n={4} id="f-portal" title="بوابة العميل" optional description="يرى العميل قضاياه وجلساته ومستنداته المشارَكة وفواتيره.">
            <div className={cn('grid gap-3 rounded-xl border p-3.5 transition-colors', data.portal_active ? 'border-gold-200 bg-gold-50' : 'border-line')}>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-[10px]', data.portal_active ? 'bg-gold-100 text-gold-700' : 'bg-line-2 text-muted')}>
                  <Globe className="size-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <div id="c-portal-l" className="font-bold text-ink">{data.portal_active ? 'البوابة مفعّلة' : 'البوابة معطّلة'}</div>
                  <div className="text-[12px] text-subtle">
                    {data.portal_active
                      ? 'سيدخل العميل بالبريد الإلكتروني وكلمة المرور أدناه.'
                      : 'فعّلها لإنشاء حساب دخول بالبريد الإلكتروني أعلاه.'}
                  </div>
                </div>
                <Switch checked={data.portal_active} onChange={(v) => setData('portal_active', v)} label="تفعيل بوابة العميل" />
              </div>

              <AnimatePresence initial={false}>
                {data.portal_active && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <Field
                      id="c-pw"
                      label={passwordRequired ? 'كلمة المرور الأولى' : 'كلمة مرور جديدة'}
                      required={passwordRequired}
                      optional={!passwordRequired}
                      error={errors.portal_password}
                      hint={passwordRequired
                        ? `${PASSWORD_HINT} سلّمها للعميل بقناة آمنة؛ لا تُرسل في البريد آلياً، ويغيّرها العميل عند أول دخول.`
                        : 'اتركها فارغة للإبقاء على كلمة المرور الحالية.'}
                    >
                      {(a) => (
                        <>
                          <div className="flex flex-wrap gap-2">
                            <input {...a} type="text" dir="ltr" autoComplete="new-password" spellCheck={false} className={cn(inputClass(Boolean(errors.portal_password), true), 'min-w-[180px] flex-1 font-mono')} value={data.portal_password} onChange={(e) => setData('portal_password', e.target.value)} placeholder="10 أحرف على الأقل" />
                            <button type="button" onClick={applyGenerated} className={btn('ghost')}>
                              {justGenerated ? <Check aria-hidden="true" /> : <KeyRound aria-hidden="true" />}توليد
                            </button>
                            <button type="button" onClick={copyPassword} disabled={!data.portal_password} className={btn('ghost')}>
                              <Copy aria-hidden="true" />نسخ
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span aria-hidden="true" className="flex flex-1 gap-1">
                              {[1, 2, 3, 4].map((seg) => (
                                <span key={seg} className={cn('h-1 flex-1 rounded-[3px]', strength >= seg ? (strength <= 1 ? 'bg-danger' : strength === 2 ? 'bg-warning' : 'bg-success') : 'bg-line-2')} />
                              ))}
                            </span>
                            {strength > 0 && <span className="text-[11.5px] font-semibold text-subtle">{STRENGTH_LABEL[strength]}</span>}
                          </div>
                        </>
                      )}
                    </Field>
                    <Field
                      id="c-pw-confirm"
                      label="تأكيد كلمة المرور"
                      required={passwordRequired}
                      error={errors.portal_password_confirmation}
                      className="mt-3"
                    >
                      {(a) => (
                        <input {...a} type="text" dir="ltr" autoComplete="new-password" spellCheck={false}
                          className={cn(inputClass(Boolean(errors.portal_password_confirmation), true), 'font-mono')}
                          value={data.portal_password_confirmation}
                          onChange={(e) => setData('portal_password_confirmation', e.target.value)} />
                      )}
                    </Field>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </FormSection>

          <FormSection n={5} id="f-notes" title="ملاحظات" optional>
            <textarea
              aria-labelledby="f-notes"
              className={textareaClass(Boolean(errors.notes))}
              value={data.notes}
              onChange={(e) => setData('notes', e.target.value)}
              placeholder="طبيعة العلاقة، طريقة التواصل المفضّلة، أي سياق يحتاجه الفريق…"
            />
          </FormSection>

          <FormBar>
            <button type="submit" disabled={processing} className={btn('primary', 'lg')}>
              <Save aria-hidden="true" />{mode === 'create' ? 'حفظ العميل' : 'حفظ التعديلات'}
            </button>
            {mode === 'create' && canOpenCase && (
              <button type="button" disabled={processing} onClick={(e) => submit(e, 'case')} className={btn('ghost', 'lg')}>
                <Scale aria-hidden="true" />حفظ وفتح قضية له
              </button>
            )}
            <Link href={cancelHref} className={btn('text', 'md', 'ms-auto')}>إلغاء</Link>
          </FormBar>
        </div>

        <PreviewAside label="معاينة العميل">
          <Card labelledBy="pv-title">
            <CardHead id="pv-title" tone="gold" icon={<Eye className="size-4" />} title="هكذا سيظهر العميل" />
            <div className="grid gap-3 p-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={cn(
                  'grid size-[38px] shrink-0 place-items-center rounded-[10px] border',
                  company ? 'border-gold-100 bg-gold-50 text-gold-700' : 'border-navy-100 bg-navy-50 text-navy-700',
                )}>
                  {company ? <Building2 className="size-[18px]" /> : <User className="size-[18px]" />}
                </span>
                <div className="min-w-0">
                  <div data-testid="preview-name" className={cn('truncate text-[15px] font-extrabold leading-[1.4]', previewName ? 'text-navy-900' : 'text-placeholder')}>
                    {previewName || (company ? 'الاسم التجاري' : 'الاسم الكامل')}
                  </div>
                  <div className="text-[12px] text-subtle">{company ? 'شركة' : 'فرد'} · {cityName ?? 'المدينة'}</div>
                </div>
              </div>
              <dl className="grid gap-1.5 text-[12.5px]">
                {previewRows.map(([k, v, ltr]) => (
                  <div key={k} className="flex justify-between gap-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd dir={ltr ? 'ltr' : undefined} className="truncate font-bold text-ink">{v || '—'}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-2.5">
                  <dt className="text-muted">البوابة</dt>
                  <dd className="font-bold text-ink">{data.portal_active ? 'مفعّلة' : 'معطّلة'}</dd>
                </div>
              </dl>
            </div>
          </Card>

          <section aria-labelledby="req-title" className="rounded-xl border border-line bg-white">
            <h2 id="req-title" className="px-4 pb-1.5 pt-3.5 text-[11px] font-extrabold tracking-[0.04em] text-muted">المطلوب للحفظ</h2>
            <ul className="pb-2.5">
              {checklist.map((item) => (
                <li key={item.key} className="grid grid-cols-[22px_minmax(0,1fr)] items-center gap-2 px-4 py-1.5 text-[12.5px]">
                  <span aria-hidden="true" className={cn(
                    'grid size-5 place-items-center rounded-full border-[1.5px]',
                    item.done ? 'border-success bg-success text-white' : 'border-line-strong text-transparent',
                  )}>
                    <Check className="size-3" />
                  </span>
                  <span className={cn(item.done ? 'text-muted' : 'bad' in item && item.bad ? 'font-semibold text-danger' : 'text-ink-2')}>
                    {item.label}
                    <span className="sr-only">{item.done ? ' — مكتمل' : ' — ناقص'}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex items-start gap-2.5 rounded-[10px] border border-info-line bg-info-soft px-3.5 py-3 text-[13px] text-info">
            <Info className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              {mode === 'create'
                ? 'بعد الحفظ: افتح له قضية، أو فعّل البوابة لاحقاً من «تعديل البيانات».'
                : 'تغيير نوع العميل يمحو حقول النوع الآخر عند الحفظ. كلمة المرور اختيارية هنا.'}
            </div>
          </div>
        </PreviewAside>
      </FormLayout>
    </form>
  )
}
