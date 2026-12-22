import { Head, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
  AlertTriangle, Building2, FileText, Gavel, ListChecks, Paperclip, Scale, Users,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import {
  CARD_QUIET, FormActions, FormSection, InfoNote, PageHead, PageShell, RISE, STACK, T,
} from '@/Components/shared/DetailKit'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { useLookup } from '@/lib/lookups'
import { clientLabel } from '@/lib/advisory'
import { cn } from '@/lib/utils'
import type { LegalRequest, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface CourtOption { id: number; name: string; city: string }

interface Props extends PageProps {
  request: LegalRequest
  /** What conversion will carry across — counted on the server, not in JS. */
  moving: { attachments: number; shared: number; tasks: number }
  lawyers: Pick<User, 'id' | 'name'>[]
  courts:  CourtOption[]
}

interface ConvertFormData {
  lawyer_id: string
  court_id: string
  court_division: string
  subject: string
  type: string
  client_role: string
  najiz_case_number: string
  najiz_url: string
  description: string
  filed_at: string
  [key: string]: string
}

/**
 * Conversion is a FORM, not a confirmation (requirement 11).
 *
 * A case requires a lawyer, a court, a case type and the client's standing in
 * it — four facts a request does not carry, all NOT NULL on `legal_cases`. The
 * request supplies what it can (its assignee, its subject, its description) and
 * the operator supplies the rest, next to a panel stating exactly what will move
 * so nothing about an irreversible step is a surprise.
 */
export default function AdvisoryRequestConvert({ request, moving, lawyers, courts }: Props) {
  const caseTypes   = useLookup('case_type')
  const clientRoles = useLookup('client_role')

  const { data, setData, post, processing, errors } = useForm<ConvertFormData>({
    // The adviser who did the advisory work is the obvious first candidate to
    // run the case — pre-filled, and freely changed.
    lawyer_id:         request.assigned_to ?? '',
    court_id:          '',
    court_division:    '',
    subject:           request.subject,
    type:              '',
    client_role:       '',
    najiz_case_number: '',
    najiz_url:         '',
    description:       request.description ?? '',
    filed_at:          '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post(`/advisory/requests/${request.id}/convert`)
  }

  const internal = moving.attachments - moving.shared

  return (
    <AppLayout>
      <Head title={`تحويل ${request.request_number} إلى قضية`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'الطلبات القانونية', href: '/advisory/requests' },
              { label: request.request_number, href: `/advisory/requests/${request.id}` },
              { label: 'تحويل إلى قضية' },
            ]}
          />

          <PageHead
            icon={<Scale className="size-6" />}
            title="تحويل الطلب إلى قضية"
            subtitle={`${request.request_number} — ${request.subject}`}
          />

          <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
            <motion.div variants={RISE}>
              <InfoNote tone={T.warning} icon={<AlertTriangle className="size-[18px]" />}>
                <strong>إجراء نهائي.</strong> بعد التحويل يصبح الطلب للقراءة فقط ولا يقبل أي انتقال حالة آخر —
                ويبقى في السجل كمصدر للقضية. العمل يستكمل داخل القضية الجديدة.
              </InfoNote>
            </motion.div>

            <form onSubmit={submit} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="space-y-5 lg:col-span-2">
                <motion.div variants={RISE}>
                  <FormSection
                    icon={<Gavel className="size-[18px]" />}
                    title="بيانات القضية"
                    description="ما لا يحمله الطلب: المحكمة والمحامي وتصنيف القضية"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-2">
                      <FormField label="الموضوع" required error={errors.subject} htmlFor="convert-subject" describedById="convert-subject-msg" className="sm:col-span-2">
                        <Input
                          id="convert-subject"
                          value={data.subject}
                          onChange={(e) => setData('subject', e.target.value)}
                          maxLength={300}
                          error={!!errors.subject}
                          aria-invalid={!!errors.subject}
                          aria-describedby="convert-subject-msg"
                        />
                      </FormField>

                      <FormField label="المحامي المسؤول" required error={errors.lawyer_id} htmlFor="convert-lawyer" describedById="convert-lawyer-msg" helper="مقترح: المستشار المُسنَد إليه الطلب.">
                        <Select
                          id="convert-lawyer"
                          value={data.lawyer_id}
                          onChange={(e) => setData('lawyer_id', e.target.value)}
                          error={!!errors.lawyer_id}
                          aria-invalid={!!errors.lawyer_id}
                          aria-describedby="convert-lawyer-msg"
                        >
                          <option value="">— اختر المحامي —</option>
                          {lawyers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                        </Select>
                      </FormField>

                      <FormField label="المحكمة" required error={errors.court_id} htmlFor="convert-court" describedById="convert-court-msg">
                        <Select
                          id="convert-court"
                          value={data.court_id}
                          onChange={(e) => setData('court_id', e.target.value)}
                          error={!!errors.court_id}
                          aria-invalid={!!errors.court_id}
                          aria-describedby="convert-court-msg"
                        >
                          <option value="">— اختر المحكمة —</option>
                          {courts.map((c) => <option key={c.id} value={String(c.id)}>{c.name} ({c.city})</option>)}
                        </Select>
                      </FormField>

                      <FormField label="نوع القضية" required error={errors.type} htmlFor="convert-type" describedById="convert-type-msg">
                        <Select
                          id="convert-type"
                          value={data.type}
                          onChange={(e) => setData('type', e.target.value)}
                          error={!!errors.type}
                          aria-invalid={!!errors.type}
                          aria-describedby="convert-type-msg"
                        >
                          <option value="">— اختر النوع —</option>
                          {caseTypes.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </Select>
                      </FormField>

                      <FormField label="صفة الموكّل" required error={errors.client_role} htmlFor="convert-role" describedById="convert-role-msg" helper="تُسجَّل تلقائياً كصفة الموكّل في قائمة الأطراف.">
                        <Select
                          id="convert-role"
                          value={data.client_role}
                          onChange={(e) => setData('client_role', e.target.value)}
                          error={!!errors.client_role}
                          aria-invalid={!!errors.client_role}
                          aria-describedby="convert-role-msg"
                        >
                          <option value="">— اختر الصفة —</option>
                          {clientRoles.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </Select>
                      </FormField>

                      <FormField label="الدائرة" error={errors.court_division} htmlFor="convert-division" describedById="convert-division-msg">
                        <Input
                          id="convert-division"
                          value={data.court_division}
                          onChange={(e) => setData('court_division', e.target.value)}
                          maxLength={100}
                          placeholder="مثال: الدائرة التجارية الثالثة"
                          error={!!errors.court_division}
                          aria-describedby="convert-division-msg"
                        />
                      </FormField>

                      <FormField label="تاريخ القيد" error={errors.filed_at} htmlFor="convert-filed" describedById="convert-filed-msg">
                        <Input
                          id="convert-filed"
                          type="date"
                          dir="ltr"
                          value={data.filed_at}
                          onChange={(e) => setData('filed_at', e.target.value)}
                          error={!!errors.filed_at}
                          aria-describedby="convert-filed-msg"
                        />
                      </FormField>
                    </div>
                  </FormSection>
                </motion.div>

                <motion.div variants={RISE}>
                  <FormSection
                    icon={<FileText className="size-[18px]" />}
                    title="ناجز والوصف"
                    description="اختيارية — تُكمَّل لاحقاً من صفحة القضية"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="رقم القضية في ناجز" error={errors.najiz_case_number} htmlFor="convert-najiz" describedById="convert-najiz-msg">
                        <Input
                          id="convert-najiz"
                          dir="ltr"
                          value={data.najiz_case_number}
                          onChange={(e) => setData('najiz_case_number', e.target.value)}
                          maxLength={50}
                          error={!!errors.najiz_case_number}
                          aria-describedby="convert-najiz-msg"
                        />
                      </FormField>

                      <FormField label="رابط ناجز" error={errors.najiz_url} htmlFor="convert-najiz-url" describedById="convert-najiz-url-msg">
                        <Input
                          id="convert-najiz-url"
                          dir="ltr"
                          type="url"
                          value={data.najiz_url}
                          onChange={(e) => setData('najiz_url', e.target.value)}
                          maxLength={500}
                          error={!!errors.najiz_url}
                          aria-invalid={!!errors.najiz_url}
                          aria-describedby="convert-najiz-url-msg"
                        />
                      </FormField>

                      <FormField label="وصف القضية" error={errors.description} htmlFor="convert-description" describedById="convert-description-msg" className="sm:col-span-2" helper="منقول من وصف الطلب — عدّله ليصف النزاع لا الاستشارة.">
                        <Textarea
                          id="convert-description"
                          rows={4}
                          value={data.description}
                          onChange={(e) => setData('description', e.target.value)}
                          error={!!errors.description}
                          aria-describedby="convert-description-msg"
                        />
                      </FormField>
                    </div>
                  </FormSection>
                </motion.div>

                <FormActions
                  submitLabel="تحويل إلى قضية"
                  submitIcon={<Scale className="size-4" />}
                  processing={processing}
                  onCancel={() => window.history.back()}
                />
              </div>

              {/* ── What moves ─────────────────────────────────────────── */}
              <motion.aside variants={RISE} className={cn(CARD_QUIET, 'h-fit p-5 lg:sticky lg:top-6')}>
                <h2 className="text-[15px] font-bold text-[#16233f]">ما سينتقل إلى القضية</h2>

                <ul className="mt-4 space-y-3 text-[13.5px] text-[#4a5568]">
                  <Row icon={<Users className="size-4" />} label="الموكّل">
                    {clientLabel(request.client)} — يُضاف تلقائياً كطرف في القضية
                  </Row>

                  <Row icon={<Paperclip className="size-4" />} label="المرفقات">
                    {moving.attachments === 0 ? 'لا مرفقات على هذا الطلب' : (
                      <>
                        {moving.attachments} مرفق يُنسَخ إلى مستندات القضية
                        {internal > 0 && (
                          <span className="mt-1 block text-[12.5px] text-[#8a94a6]">
                            {internal} منها داخلي ويبقى غير مشترك مع العميل
                          </span>
                        )}
                      </>
                    )}
                  </Row>

                  <Row icon={<ListChecks className="size-4" />} label="المهام">
                    {moving.tasks === 0
                      ? 'لا مهام مفتوحة على هذا الطلب'
                      : `${moving.tasks} مهمة تُربط بالقضية وتبقى مرتبطة بالطلب أيضاً`}
                  </Row>

                  <Row icon={<Building2 className="size-4" />} label="الطلب نفسه">
                    يبقى في سجل الاستشارات بحالة «محوّل إلى قضية»، ويظل خطّه الزمني ومرفقاته كما هي
                  </Row>
                </ul>

                <p className="mt-4 border-t border-[#e3e8f0] pt-3 text-[12.5px] leading-relaxed text-[#8a94a6]">
                  يُولَّد رقم القضية تلقائياً بصيغة <span dir="ltr" className="font-mono">C-XXXX</span>،
                  ويصل إشعار للمحامي المسؤول وللشركة.
                </p>
              </motion.aside>
            </form>
          </motion.div>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-white text-[#27406f] ring-1 ring-inset ring-[#e3e8f0]">
        {icon}
      </span>
      <span>
        <span className="block text-[12px] font-semibold uppercase tracking-wide text-[#8a94a6]">{label}</span>
        {children}
      </span>
    </li>
  )
}
