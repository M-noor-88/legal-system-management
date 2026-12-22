import { useForm } from '@inertiajs/react'
import { Building2, Download, Eye, EyeOff, FileText, Lock, Paperclip, Trash2, Upload } from 'lucide-react'
import { router } from '@inertiajs/react'
import { CARD_QUIET, Empty, T, fmtDateTime } from '@/Components/shared/DetailKit'
import { useConfirm } from '@/Components/ui/ConfirmDialog'
import { fileSize } from '@/lib/advisory'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { RequestAttachment } from '@/types/models'

interface Props {
    attachments: RequestAttachment[]
    /** Where a new file is POSTed. */
    uploadUrl: string
    canUpload: boolean
    /**
     * Office only: publish/unpublish and delete. On the portal it is always
     * false — the company sees only what was shared with it anyway.
     */
    canManage?: boolean
    /**
     * Whether a file may be PUBLISHED to the company (defaults to canManage).
     * False once the request is converted/cancelled: withdrawing a shared file
     * and deleting stay available, publishing a new one does not.
     */
    canShare?: boolean
    /** Base for the share/delete URLs, e.g. `/advisory/requests/{id}/attachments`. */
    manageBase?: string
    maxKb?: number
    emptyHint?: string
}

const ACCEPT = '.pdf,.docx,.xlsx,.jpg,.jpeg,.png'

/**
 * Files on a request — one component for the office and the portal.
 *
 * The office view carries a visibility switch per row, because "the company can
 * see this" is the single fact an operator needs before they upload a draft.
 */
export function AttachmentList({
    attachments,
    uploadUrl,
    canUpload,
    canManage = false,
    canShare,
    manageBase,
    maxKb = 20480,
    emptyHint,
}: Props) {
    const { confirm, confirmDialog } = useConfirm()
    const mayPublish = canShare ?? canManage

    const form = useForm<{ file: File | null; is_shared: boolean }>({
        file:      null,
        is_shared: false,
    })

    function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!form.data.file) return

        form.post(uploadUrl, {
            forceFormData:  true,
            preserveScroll: true,
            onSuccess: () => form.reset(),
            onError:   reportError,
        })
    }

    async function remove(a: RequestAttachment) {
        const ok = await confirm({
            title:        `حذف المرفق «${a.name}»؟`,
            message:      'يُحذف الملف نهائياً من الخادم ولا يمكن التراجع.',
            confirmLabel: 'حذف المرفق',
            tone:         'danger',
        })

        if (ok) {
            router.delete(`${manageBase}/${a.id}`, { preserveScroll: true, onError: reportError })
        }
    }

    return (
        <div className="space-y-4 p-5">
            {attachments.length === 0 ? (
                <Empty
                    icon={<Paperclip className="size-7" />}
                    title="لا مرفقات بعد"
                    description={emptyHint ?? 'الملفات المرفوعة هنا محفوظة على تخزين خاص، ولا تُفتح إلا من داخل النظام.'}
                />
            ) : (
                <ul className="space-y-2">
                    {attachments.map((a) => (
                        <li
                            key={a.id}
                            className={cn(
                                CARD_QUIET,
                                'flex flex-wrap items-center gap-3 p-3',
                                a.is_internal && 'border-s-4 border-s-[#c9a227] bg-[#fffdf6]',
                            )}
                        >
                            <span className={cn(
                                'grid size-9 shrink-0 place-items-center rounded-lg',
                                a.is_client_upload ? 'bg-[#e6f0fb] text-[#27406f]' : 'bg-[#16233f]/[0.06] text-[#27406f]',
                            )}>
                                {a.is_client_upload ? <Building2 className="size-4" /> : <FileText className="size-4" />}
                            </span>

                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="truncate text-[13.5px] font-bold text-[#1c2434]">{a.name}</span>
                                    {a.is_internal && (
                                        <span className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold', T.gold)}>
                                            <Lock className="size-2.5" />داخلي
                                        </span>
                                    )}
                                </div>
                                <div className="mt-0.5 text-[11.5px] text-[#8a94a6]">
                                    {a.uploader} · <span dir="ltr">{fileSize(a.file_size)}</span> ·{' '}
                                    <span dir="ltr">{fmtDateTime(a.created_at)}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-1">
                                <a
                                    href={a.download_url}
                                    aria-label={`تنزيل ${a.name}`}
                                    className="grid size-8 place-items-center rounded-lg text-[#5b6677] transition-colors hover:bg-[#eef1f6] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                >
                                    <Download className="size-4" />
                                </a>

                                {canManage && manageBase && (
                                    <>
                                        {(mayPublish || !a.is_internal) && <button
                                            type="button"
                                            onClick={() => router.patch(`${manageBase}/${a.id}/share`, {}, { preserveScroll: true, onError: reportError })}
                                            aria-label={a.is_internal ? `مشاركة ${a.name} مع الشركة` : `إخفاء ${a.name} عن الشركة`}
                                            title={a.is_internal ? 'مشاركة مع الشركة' : 'إخفاء عن الشركة'}
                                            className="grid size-8 place-items-center rounded-lg text-[#5b6677] transition-colors hover:bg-[#eef1f6] hover:text-[#1e2f54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                        >
                                            {a.is_internal ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                                        </button>}
                                        <button
                                            type="button"
                                            onClick={() => void remove(a)}
                                            aria-label={`حذف ${a.name}`}
                                            className="grid size-8 place-items-center rounded-lg text-[#b04a4a] transition-colors hover:bg-[#fbeaea] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b04a4a]/30"
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {canUpload && (
                <form onSubmit={submit} className="space-y-2.5 border-t border-[#eef1f6] pt-4">
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#cfd7e3] bg-[#fafbfd] px-4 py-3 transition-colors hover:border-[#c9a227] hover:bg-[#fffdf6]">
                        <Paperclip className="size-4 shrink-0 text-[#8a94a6]" />
                        <span className="flex-1 truncate text-[13px] text-[#5b6677]">
                            {form.data.file
                                ? `${form.data.file.name} (${fileSize(form.data.file.size)})`
                                : `اختر ملفاً — PDF أو Word أو Excel أو صورة، حتى ${Math.round(maxKb / 1024)}MB`}
                        </span>
                        <input
                            type="file"
                            accept={ACCEPT}
                            aria-label="ملف المرفق"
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

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        {canManage && !mayPublish ? (
                            <span className="text-[11.5px] text-[#8a94a6]">الطلب منتهٍ — يبقى الملف المرفوع داخلياً</span>
                        ) : canManage ? (
                            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#5b6677]">
                                <input
                                    type="checkbox"
                                    checked={form.data.is_shared}
                                    onChange={(e) => form.setData('is_shared', e.target.checked)}
                                    className="size-4 rounded border-[#cfd7e3] text-[#1e2f54] focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30"
                                />
                                {/* The default is private, and the label says what
                                    the default means rather than leaving it implied. */}
                                مشاركة الملف مع الشركة فور رفعه
                                <span className="text-[11.5px] text-[#8a94a6]">(الافتراضي: داخلي)</span>
                            </label>
                        ) : (
                            <span className="text-[11.5px] text-[#8a94a6]">سيتمكن المكتب من الاطلاع على الملف مباشرة</span>
                        )}

                        <button
                            type="submit"
                            disabled={form.processing || !form.data.file}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e2f54] px-3.5 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#16233f] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Upload className="size-4" />رفع الملف
                        </button>
                    </div>
                </form>
            )}

            {confirmDialog}
        </div>
    )
}
