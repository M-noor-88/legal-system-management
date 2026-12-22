import { useState } from 'react'
import { Head, Link, router, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import {
    ArrowRight, Briefcase, Building2, Check, MessageSquare, Paperclip, Trash2, Undo2, User as UserIcon,
} from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import { AttachmentList } from '@/Components/advisory/AttachmentList'
import { CommentTimeline } from '@/Components/advisory/CommentTimeline'
import {
    CARD, RISE, STACK, T, Badge, CardHead, Hero, InfoNote, KV, fmtDate,
} from '@/Components/portal/PortalKit'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { Textarea } from '@/Components/ui/FormField'
import { portalStatus } from '@/lib/advisory'
import { useLookup } from '@/lib/lookups'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { RequestAttachment, RequestComment } from '@/types/models'

interface ContactOption {
    id:         string
    name:       string
    position:   string | null
    is_primary: boolean
}

interface Props {
    request: {
        id:             string
        request_number: string
        subject:        string
        description:    string | null
        type:           string
        status:         string
        created_at:     string
        due_date:       string | null
        contact:        { name: string; position: string | null } | null
        requesting_department: string | null
    }
    /** 🔴 External only — the server filters `is_internal` in SQL. */
    comments:    RequestComment[]
    attachments: RequestAttachment[]
    contacts:    ContactOption[]
    can:         { decide: boolean; withdraw: boolean; comment: boolean; attach: boolean }
    maxKb:       number
}

/**
 * One request, as the company sees it.
 *
 * The action block is the whole point of the page and appears on STATE, not on
 * identity: an approve button on a request nobody asked them to approve is
 * noise, and a withdraw button on work already under way is a trap.
 */
export default function PortalRequestShow({
    request, comments, attachments, contacts, can, maxKb,
}: Props) {
    const type = useLookup('legal_request_type')
    const { confirm, confirmDialog } = useConfirm()

    const [rejecting, setRejecting] = useState(false)

    const st = portalStatus(request.status)

    const actor = contacts.find((c) => c.is_primary)?.id ?? contacts[0]?.id ?? ''

    const rejectForm = useForm<{ reason: string; contact_id: string }>({
        reason:     '',
        contact_id: actor,
    })

    async function approve() {
        const ok = await confirm({
            title:        `اعتماد الطلب ${request.request_number}؟`,
            message:      'يُسجَّل اعتمادكم على الطلب ويُبلَّغ المكتب فوراً، ويصبح الطلب منجزاً.',
            confirmLabel: 'اعتماد الطلب',
            tone:         'gold',
        })

        if (ok) {
            router.post(`/portal/requests/${request.id}/approve`, { contact_id: actor }, {
                preserveScroll: true,
                onError: reportError,
            })
        }
    }

    function submitReject(e: React.FormEvent) {
        e.preventDefault()
        if (!rejectForm.data.reason.trim()) return

        rejectForm.post(`/portal/requests/${request.id}/reject`, {
            preserveScroll: true,
            onSuccess: () => { setRejecting(false); rejectForm.reset() },
            onError:   reportError,
        })
    }

    async function withdraw() {
        const ok = await confirm({
            title:        `سحب الطلب ${request.request_number}؟`,
            message:      'يُلغى الطلب ويبقى في سجلكم للمرجعية. لا يمكن التراجع بعد السحب.',
            confirmLabel: 'سحب الطلب',
            tone:         'danger',
        })

        if (ok) {
            router.post(`/portal/requests/${request.id}/withdraw`, { contact_id: actor }, { onError: reportError })
        }
    }

    return (
        <PortalLayout title="تفاصيل الطلب">
            <Head title={request.request_number} />

            <Link
                href="/portal/requests"
                className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#5b6677] transition-colors hover:text-[#1e2f54]"
            >
                <ArrowRight className="size-4" />عودة إلى طلباتي
            </Link>

            <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">
                <motion.div variants={RISE}>
                    <Hero
                        icon={<Briefcase className="size-6" />}
                        title={request.subject}
                        badges={
                            <>
                                <Badge tone={st.tone}>{st.label}</Badge>
                                <Badge tone={T.neutral}>{type.label(request.type)}</Badge>
                            </>
                        }
                    />
                </motion.div>

                {/* The one thing on this page that needs a decision. */}
                {can.decide && (
                    <motion.div variants={RISE} className={cn(CARD, 'border-[#e7d5a8] bg-[#fffdf6] p-5')}>
                        <p className="text-[14px] font-bold text-[#1c2434]">
                            هذا الطلب بانتظار اعتمادكم
                        </p>
                        <p className="mt-1 text-[13px] text-[#5b6677]">
                            راجعوا ما أرسله المكتب أدناه، ثم اعتمدوه أو أعيدوه مع ملاحظاتكم.
                        </p>

                        {rejecting ? (
                            <form onSubmit={submitReject} className="mt-4 space-y-2.5">
                                <Textarea
                                    rows={3}
                                    autoFocus
                                    value={rejectForm.data.reason}
                                    onChange={(e) => rejectForm.setData('reason', e.target.value)}
                                    placeholder="اكتبوا ملاحظاتكم — تصل إلى المستشار مباشرة…"
                                    aria-label="سبب الإرجاع"
                                    error={!!rejectForm.errors.reason}
                                />
                                {rejectForm.errors.reason && (
                                    <p className="text-[12px] text-[#d24a4a]">{rejectForm.errors.reason}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="submit"
                                        disabled={rejectForm.processing || !rejectForm.data.reason.trim()}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e2f54] px-3.5 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#16233f] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <Undo2 className="size-4" />إرسال الملاحظات
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setRejecting(false)}
                                        className="rounded-lg border border-[#e3e8f0] bg-white px-3.5 py-2 text-[13px] font-bold text-[#5b6677] transition-colors hover:bg-[#f4f6fa]"
                                    >
                                        رجوع
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => void approve()}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c9a227] px-3.5 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#b8902a]"
                                >
                                    <Check className="size-4" />اعتماد الطلب
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRejecting(true)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3e8f0] bg-white px-3.5 py-2 text-[13px] font-bold text-[#5b6677] transition-colors hover:bg-[#f4f6fa]"
                                >
                                    <Undo2 className="size-4" />إرجاع مع ملاحظات
                                </button>
                            </div>
                        )}
                    </motion.div>
                )}

                {request.status === 'cancelled' && (
                    <motion.div variants={RISE}>
                        <InfoNote tone={T.neutral} icon={<Trash2 className="size-[18px]" />}>
                            أُلغي هذا الطلب. يبقى في سجلكم للمرجعية.
                        </InfoNote>
                    </motion.div>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden lg:col-span-2')}>
                        <CardHead icon={<MessageSquare className="size-4" />} title="سجل الطلب" />
                        <CommentTimeline
                            comments={comments}
                            postUrl={`/portal/requests/${request.id}/comments`}
                            canComment={can.comment}
                            contacts={contacts}
                            emptyHint="اكتبوا هنا أي استفسار أو ملاحظة — تصل إلى المستشار المسؤول مباشرة."
                        />
                    </motion.div>

                    <div className="space-y-5">
                        <motion.div variants={RISE} className={cn(CARD, 'p-5')}>
                            <div className="space-y-3">
                                <KV label="رقم الطلب">
                                    <span dir="ltr" className="font-mono font-bold">{request.request_number}</span>
                                </KV>
                                <KV label="النوع">{type.label(request.type)}</KV>
                                <KV label="تاريخ الإرسال">{fmtDate(request.created_at)}</KV>
                                {request.contact && (
                                    <KV label="مقدّم الطلب">
                                        <span className="inline-flex items-center gap-1.5">
                                            <UserIcon className="size-3.5 text-[#8a94a6]" />
                                            {request.contact.name}
                                            {request.contact.position ? ` — ${request.contact.position}` : ''}
                                        </span>
                                    </KV>
                                )}
                                {request.requesting_department && (
                                    <KV label="الإدارة الطالبة">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Building2 className="size-3.5 text-[#8a94a6]" />
                                            {request.requesting_department}
                                        </span>
                                    </KV>
                                )}
                            </div>

                            {request.description && (
                                <p className="mt-4 whitespace-pre-line border-t border-[#eef1f6] pt-4 text-[13.5px] leading-relaxed text-[#3a4557]">
                                    {request.description}
                                </p>
                            )}
                        </motion.div>

                        <motion.div variants={RISE} className={cn(CARD, 'overflow-hidden')}>
                            <CardHead icon={<Paperclip className="size-4" />} title="المرفقات" />
                            <AttachmentList
                                attachments={attachments}
                                uploadUrl={`/portal/requests/${request.id}/attachments`}
                                canUpload={can.attach}
                                maxKb={maxKb}
                                emptyHint="لا ملفات مشتركة على هذا الطلب بعد."
                            />
                        </motion.div>

                        {/* Bounded to «لم يبدأ العمل بعد»: once an adviser is on
                            it, cancelling from one side would discard work
                            already done. */}
                        {can.withdraw && (
                            <motion.div variants={RISE} className={cn(CARD, 'p-5')}>
                                <p className="text-[12.5px] text-[#5b6677]">
                                    لم يبدأ المكتب العمل على هذا الطلب بعد، ويمكنكم سحبه.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => void withdraw()}
                                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#f0c8c8] bg-white px-3.5 py-2 text-[13px] font-bold text-[#b04a4a] transition-colors hover:bg-[#fbeaea]"
                                >
                                    <Trash2 className="size-4" />سحب الطلب
                                </button>
                            </motion.div>
                        )}
                    </div>
                </div>
            </motion.div>

            {confirmDialog}
        </PortalLayout>
    )
}
