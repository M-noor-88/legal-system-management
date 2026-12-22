import { Head, Link, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { ArrowRight, Briefcase, Paperclip, Send } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { CARD, RISE, STACK, PortalPageHead } from '@/Components/portal/PortalKit'
import { FormField, Input, Select, Textarea } from '@/Components/ui/FormField'
import { fileSize } from '@/lib/advisory'
import { useLookup } from '@/lib/lookups'
import { cn } from '@/lib/utils'

interface ContactOption {
    id:         string
    name:       string
    position:   string | null
    is_primary: boolean
}

interface Props {
    contacts: ContactOption[]
    /** Server-sent, not inferred: a company with no representatives is still a company. */
    isCompany: boolean
    maxKb:     number
}

const ACCEPT = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png'

/**
 * The one request type that implies a second record (D-08). A literal, matching
 * the server's `AdvisoryContractService::REVIEW_TYPE`: request types are
 * admin-managed master data, so the KEY is the stable thing, not an enum case.
 */
const CONTRACT_REVIEW = 'contract_review'

/**
 * Submitting a request — the lowest-friction form in the product.
 *
 * What it does NOT ask is the design, and the line runs between two kinds of
 * missing field:
 *
 *  · Facts only the OFFICE can judge are never asked. Priority especially —
 *    offered as a field, every request arrives "high", which is the same as
 *    having no priority at all. Same for the due date, the expected days, and
 *    whether the output will need the company's signature: all of those are
 *    decided while reading the request, not before it is written.
 *  · Facts only the COMPANY holds ARE asked, because not asking here just moves
 *    the question to a phone call. That is the requesting department and the
 *    representative — both company-only, both absent for an individual client,
 *    who IS the requester and has neither.
 *
 * The representative select is pre-filled with the primary contact, so the one
 * question D-11 genuinely needs answering is already answered.
 */
export default function PortalRequestCreate({ contacts, isCompany, maxKb }: Props) {
    const type = useLookup('legal_request_type')

    const form = useForm<{
        type: string
        subject: string
        description: string
        contact_id: string
        requesting_department: string
        contract_title: string
        contract_counterparty: string
        file: File | null
    }>({
        type:        '',
        subject:     '',
        description: '',
        contact_id:  contacts.find((c) => c.is_primary)?.id ?? contacts[0]?.id ?? '',
        requesting_department: '',
        contract_title:        '',
        contract_counterparty: '',
        file:        null,
    })

    // The two extra questions a contract review needs — and only a contract
    // review. Everything else the office establishes while reading the document.
    const isContractReview = form.data.type === CONTRACT_REVIEW

    function submit(e: React.FormEvent) {
        e.preventDefault()
        form.post('/portal/requests', { forceFormData: true })
    }

    return (
        <PortalLayout title="طلب قانوني جديد">
            <Head title="طلب قانوني جديد" />

            <Link
                href="/portal/requests"
                className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#1e2f54]"
            >
                <ArrowRight className="size-4" />عودة إلى طلباتي
            </Link>

            <PortalPageHead
                icon={<Briefcase className="size-6" />}
                title="طلب قانوني جديد"
                subtitle="أرسلوا طلبكم وسيصل المكتب فوراً — نتولّى تصنيفه وإسناده والرد عليكم."
            />

            <motion.form
                onSubmit={submit}
                variants={STACK}
                initial="initial"
                animate="animate"
                className={cn(CARD, 'space-y-5 p-6')}
            >
                <motion.div variants={RISE} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="نوع الطلب" required error={form.errors.type} htmlFor="portal-request-type">
                        <Select
                            id="portal-request-type"
                            value={form.data.type}
                            onChange={(e) => form.setData('type', e.target.value)}
                            error={!!form.errors.type}
                        >
                            <option value="">— اختر النوع —</option>
                            {type.options.map((o) => (
                                <option key={o.value} value={o.value}>{o.label}</option>
                            ))}
                        </Select>
                    </FormField>

                    {/* Hidden entirely for an individual client: they ARE the
                        requester, so there is nobody to name (S4). A company
                        with no representatives registered yet gets the same
                        treatment — there is nothing to pick from. */}
                    {isCompany && contacts.length > 0 && (
                        <FormField
                            label="مقدّم الطلب"
                            error={form.errors.contact_id}
                            helper="يظهر اسمه إلى جانب اسم الشركة في سجل الطلب."
                            htmlFor="portal-request-contact"
                        >
                            <Select
                                id="portal-request-contact"
                                value={form.data.contact_id}
                                onChange={(e) => form.setData('contact_id', e.target.value)}
                                error={!!form.errors.contact_id}
                            >
                                {contacts.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.position ? ` — ${c.position}` : ''}
                                    </option>
                                ))}
                            </Select>
                        </FormField>
                    )}
                </motion.div>

                {/* Company-only, and asked HERE rather than left to the office:
                    which department inside the company is asking is something
                    only the company knows. */}
                {isCompany && (
                    <motion.div variants={RISE}>
                        <FormField
                            label="الإدارة الطالبة"
                            error={form.errors.requesting_department}
                            helper="اختياري — الإدارة التي يخصّها الطلب داخل شركتكم، كما تسمّونها."
                            htmlFor="portal-request-department"
                        >
                            <Input
                                id="portal-request-department"
                                value={form.data.requesting_department}
                                onChange={(e) => form.setData('requesting_department', e.target.value)}
                                placeholder="مثال: إدارة المشتريات"
                                maxLength={150}
                                error={!!form.errors.requesting_department}
                            />
                        </FormField>
                    </motion.div>
                )}

                {/* Asked only for «مراجعة عقد» — and asked at all because the
                    name of the contract and the party it is with are facts only
                    the company holds. The office would otherwise learn them by
                    telephone, which is the same friction moved somewhere worse.
                    Both are optional: a company that fills in neither still gets
                    a contract record, titled from the subject. */}
                {isContractReview && (
                    <motion.div variants={RISE} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <FormField
                            label="اسم العقد"
                            error={form.errors.contract_title}
                            helper="اختياري — كما تسمّونه لديكم، ليُحفظ باسمه في أرشيف عقودكم."
                            htmlFor="portal-request-contract-title"
                        >
                            <Input
                                id="portal-request-contract-title"
                                value={form.data.contract_title}
                                onChange={(e) => form.setData('contract_title', e.target.value)}
                                placeholder="مثال: عقد توريد المواد الخام 2026"
                                maxLength={300}
                                error={!!form.errors.contract_title}
                            />
                        </FormField>

                        <FormField
                            label="الطرف الآخر"
                            error={form.errors.contract_counterparty}
                            helper="اختياري — الجهة التي تعاقدتم معها."
                            htmlFor="portal-request-contract-counterparty"
                        >
                            <Input
                                id="portal-request-contract-counterparty"
                                value={form.data.contract_counterparty}
                                onChange={(e) => form.setData('contract_counterparty', e.target.value)}
                                placeholder="مثال: شركة الخليج للصناعات"
                                maxLength={200}
                                error={!!form.errors.contract_counterparty}
                            />
                        </FormField>
                    </motion.div>
                )}

                <motion.div variants={RISE}>
                    <FormField label="الموضوع" required error={form.errors.subject} htmlFor="portal-request-subject">
                        <Input
                            id="portal-request-subject"
                            value={form.data.subject}
                            onChange={(e) => form.setData('subject', e.target.value)}
                            placeholder="مثال: مراجعة عقد توريد مع مورّد جديد"
                            error={!!form.errors.subject}
                        />
                    </FormField>
                </motion.div>

                <motion.div variants={RISE}>
                    <FormField
                        label="تفاصيل الطلب"
                        error={form.errors.description}
                        helper="كلما كان الوصف أوضح، كان الرد أسرع وأدق."
                        htmlFor="portal-request-description"
                    >
                        <Textarea
                            id="portal-request-description"
                            rows={5}
                            value={form.data.description}
                            onChange={(e) => form.setData('description', e.target.value)}
                            placeholder="اشرحوا ما تحتاجونه من المكتب…"
                            error={!!form.errors.description}
                        />
                    </FormField>
                </motion.div>

                <motion.div variants={RISE} className="space-y-2">
                    <span className="block text-[13px] font-semibold text-[#1e2f54]">مرفق (اختياري)</span>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#cfd7e3] bg-[#fafbfd] px-4 py-3 transition-colors hover:border-[#c9a227] hover:bg-[#fffdf6]">
                        <Paperclip className="size-4 shrink-0 text-[#8a94a6]" />
                        <span className="flex-1 truncate text-[13px] text-[#5b6677]">
                            {form.data.file
                                ? `${form.data.file.name} (${fileSize(form.data.file.size)})`
                                : `أرفقوا العقد أو المستند — حتى ${Math.round(maxKb / 1024)}MB`}
                        </span>
                        <input
                            type="file"
                            accept={ACCEPT}
                            aria-label="ملف مرفق بالطلب"
                            onChange={(e) => form.setData('file', e.target.files?.[0] ?? null)}
                            className="hidden"
                        />
                    </label>
                    {form.progress && (
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#eef1f6]">
                            <div className="h-full bg-[#c9a227] transition-all" style={{ width: `${form.progress.percentage}%` }} />
                        </div>
                    )}
                    {form.errors.file && <p className="text-[12px] text-[#d24a4a]">{form.errors.file}</p>}
                </motion.div>

                <motion.div variants={RISE} className="flex items-center gap-3 border-t border-[#eef1f6] pt-4">
                    <button
                        type="submit"
                        disabled={form.processing || !form.data.type || !form.data.subject.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#c9a227] px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#b8902a] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <Send className="size-4" />إرسال الطلب
                    </button>
                    <Link
                        href="/portal/requests"
                        className="rounded-lg border border-[#e3e8f0] px-4 py-2.5 text-[13.5px] font-bold text-[#5b6677] transition-colors hover:bg-[#f4f6fa]"
                    >
                        إلغاء
                    </Link>
                </motion.div>
            </motion.form>
        </PortalLayout>
    )
}
