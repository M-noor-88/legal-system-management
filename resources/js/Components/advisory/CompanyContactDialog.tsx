import { useForm } from '@inertiajs/react'
import { Loader2, UserPlus } from 'lucide-react'
import { useEffect } from 'react'
import { Modal } from '@/Components/ui/Modal'
import { FormField, Input } from '@/Components/ui/FormField'
import { BTN } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import type { ClientContact } from '@/types/models'

export interface ContactDialogState {
  /** null = adding, a contact = editing that one. */
  contact: ClientContact | null
}

/**
 * Add or edit a company representative.
 *
 * One dialog for both, because the fields are identical and a separate "edit"
 * surface would drift. `useForm` is re-seeded whenever the target changes —
 * without that, opening the dialog on a second contact would show the first
 * one's values.
 */
export function CompanyContactDialog({ open, companyId, contact, isOnly, onClose }: {
  open:      boolean
  companyId: string
  /** null when adding. */
  contact:   ClientContact | null
  /** True when this is the company's only contact — the primary toggle locks. */
  isOnly:    boolean
  onClose:   () => void
}) {
  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
    name:       '',
    position:   '',
    phone:      '',
    email:      '',
    is_primary: false,
  })

  useEffect(() => {
    if (!open) return
    clearErrors()
    setData({
      name:       contact?.name ?? '',
      position:   contact?.position ?? '',
      phone:      contact?.phone ?? '',
      email:      contact?.email ?? '',
      is_primary: contact?.is_primary ?? false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contact?.id])

  function submit(e: React.FormEvent) {
    e.preventDefault()

    const done = { preserveScroll: true, onSuccess: () => { reset(); onClose() } }

    if (contact) put(`/advisory/companies/${companyId}/contacts/${contact.id}`, done)
    else post(`/advisory/companies/${companyId}/contacts`, done)
  }

  // The server refuses to leave a company with contacts but no primary, so the
  // toggle is locked rather than allowed to submit something that comes back
  // silently corrected.
  const primaryLocked = Boolean(contact?.is_primary) && isOnly

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={contact ? 'تعديل بيانات الممثل' : 'إضافة ممثل'}
      subtitle="بيانات وصفية للتواصل — لا تمنح الممثل أي صلاحية دخول للبوابة"
      footer={
        <>
          <button type="button" onClick={submit} disabled={processing} className={BTN.primary}>
            {processing ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            {contact ? 'حفظ التعديلات' : 'إضافة الممثل'}
          </button>
          <button type="button" onClick={onClose} className={BTN.ghost}>إلغاء</button>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormField label="الاسم" required error={errors.name} htmlFor="contact-name" describedById="contact-name-msg">
          <Input
            id="contact-name"
            value={data.name}
            onChange={(e) => setData('name', e.target.value)}
            placeholder="مثال: أحمد العتيبي"
            maxLength={150}
            error={!!errors.name}
            aria-invalid={!!errors.name}
            aria-describedby="contact-name-msg"
          />
        </FormField>

        <FormField
          label="المنصب"
          error={errors.position}
          htmlFor="contact-position"
          describedById="contact-position-msg"
          helper="يظهر بجانب الاسم عند اختياره كطالب للخدمة."
        >
          <Input
            id="contact-position"
            value={data.position}
            onChange={(e) => setData('position', e.target.value)}
            placeholder="مثال: مدير الشؤون القانونية"
            maxLength={150}
            error={!!errors.position}
            aria-invalid={!!errors.position}
            aria-describedby="contact-position-msg"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="الجوال" error={errors.phone} htmlFor="contact-phone" describedById="contact-phone-msg">
            <Input
              id="contact-phone"
              value={data.phone}
              onChange={(e) => setData('phone', e.target.value)}
              dir="ltr"
              inputMode="tel"
              placeholder="+966501234567"
              error={!!errors.phone}
              aria-invalid={!!errors.phone}
              aria-describedby="contact-phone-msg"
            />
          </FormField>

          <FormField label="البريد الإلكتروني" error={errors.email} htmlFor="contact-email" describedById="contact-email-msg">
            <Input
              id="contact-email"
              type="email"
              value={data.email}
              onChange={(e) => setData('email', e.target.value)}
              dir="ltr"
              placeholder="name@company.sa"
              maxLength={150}
              error={!!errors.email}
              aria-invalid={!!errors.email}
              aria-describedby="contact-email-msg"
            />
          </FormField>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e3e8f0] bg-[#fafbfd] p-4">
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-[#1c2434]">الممثل الرئيسي للشركة</div>
            <p className="mt-1 text-[12px] leading-relaxed text-[#8a94a6]">
              {primaryLocked
                ? 'هذا هو الممثل الوحيد للشركة، فيبقى رئيسياً حتى يُضاف غيره.'
                : 'يُقترح تلقائياً عند تسجيل طلب جديد. ممثل رئيسي واحد لكل شركة.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={data.is_primary}
            aria-label="الممثل الرئيسي للشركة"
            disabled={primaryLocked}
            onClick={() => setData('is_primary', !data.is_primary)}
            dir="ltr"
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/45',
              'disabled:cursor-not-allowed disabled:opacity-60',
              data.is_primary ? 'bg-[#111d3c]' : 'bg-slate-300',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'block h-5 w-5 rounded-full bg-white shadow-md transition-transform',
                data.is_primary ? 'translate-x-5' : 'translate-x-0',
              )}
            />
          </button>
        </div>
      </form>
    </Modal>
  )
}
