import { useForm } from '@inertiajs/react'
import { Building2, Lock, Send, Stamp, User as UserIcon } from 'lucide-react'
import { CARD_QUIET, Empty, T, fmtDateTime } from '@/Components/shared/DetailKit'
import { Toggle } from '@/Components/ui/Toggle'
import { reportError } from '@/lib/reportError'
import { cn } from '@/lib/utils'
import type { RequestComment } from '@/types/models'

interface ContactOption {
    id: string
    name: string
    position: string | null
    is_primary: boolean
}

interface Props {
    comments: RequestComment[]
    /** Where a new comment is POSTed. Differs per side; nothing else does. */
    postUrl: string
    canComment: boolean
    /**
     * Whether the internal switch is offered. Always false on the portal — the
     * server coerces it too, so this is UX, not the boundary.
     */
    canInternal?: boolean
    /**
     * Office only: the request is converted/cancelled, so nothing new reaches the
     * company — every entry is an internal note and the switch is not offered.
     * The server refuses a public comment too; this keeps the form honest.
     */
    internalOnly?: boolean
    /** Portal only: who inside the company is writing (D-11). */
    contacts?: ContactOption[]
    emptyHint?: string
}

/**
 * The request timeline — one component, two audiences.
 *
 * The visual weight is spent on ONE thing: telling an internal note apart from
 * something the company will read. A staff member who cannot see that difference
 * at a glance will eventually type an internal assessment into a client-facing
 * box, and no amount of server-side filtering helps once they have.
 */
export function CommentTimeline({
    comments,
    postUrl,
    canComment,
    canInternal = false,
    internalOnly = false,
    contacts,
    emptyHint,
}: Props) {
    const form = useForm<{ body: string; is_internal: boolean; contact_id: string }>({
        body:        '',
        is_internal: internalOnly,
        // Pre-filled with the primary representative: the company already knows
        // who is at the keyboard, and asking is a question with one likely answer.
        contact_id:  contacts?.find((c) => c.is_primary)?.id ?? contacts?.[0]?.id ?? '',
    })

    function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!form.data.body.trim()) return

        if (internalOnly) form.transform((d) => ({ ...d, is_internal: true }))

        form.post(postUrl, {
            preserveScroll: true,
            onSuccess: () => form.setData((d) => ({ ...d, body: '' })),
            onError:   reportError,
        })
    }

    return (
        <div className="space-y-4 p-5">
            {comments.length === 0 ? (
                <Empty
                    icon={<Send className="size-7" />}
                    title="لا تعليقات بعد"
                    description={emptyHint ?? 'كل ما يُكتب هنا يبقى في سجل الطلب مع اسم كاتبه ووقته.'}
                />
            ) : (
                <ol className="space-y-3">
                    {comments.map((c) => (
                        <CommentRow key={c.id} comment={c} />
                    ))}
                </ol>
            )}

            {canComment && (
                <form onSubmit={submit} className="space-y-2.5 border-t border-[#eef1f6] pt-4">
                    {contacts && contacts.length > 0 && (
                        <label className="flex flex-wrap items-center gap-2 text-[12px] text-[#5b6677]">
                            بصفتي
                            <select
                                value={form.data.contact_id}
                                onChange={(e) => form.setData('contact_id', e.target.value)}
                                aria-label="الممثل الذي يكتب التعليق"
                                className="rounded-lg border border-[#e3e8f0] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#1c2434]"
                            >
                                {contacts.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.position ? ` — ${c.position}` : ''}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    <textarea
                        value={form.data.body}
                        onChange={(e) => form.setData('body', e.target.value)}
                        rows={3}
                        aria-label="نص التعليق"
                        placeholder={form.data.is_internal
                            ? 'ملاحظة داخلية لفريق المكتب…'
                            : 'اكتب تعليقاً…'}
                        className={cn(
                            'w-full resize-y rounded-lg border px-3 py-2 text-[13.5px] text-[#1c2434] transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/30',
                            form.data.is_internal
                                ? 'border-[#e7d5a8] bg-[#fffdf6]'
                                : 'border-[#e3e8f0] bg-white',
                        )}
                    />
                    {form.errors.body && <p className="text-[12px] text-[#d24a4a]">{form.errors.body}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        {internalOnly ? (
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#b8902a]">
                                <Lock className="size-3.5" />
                                الطلب منتهٍ — تُحفظ الملاحظة داخلياً ولا تراها الشركة
                            </span>
                        ) : canInternal ? (
                            <div className="flex items-center gap-2.5">
                                <Toggle
                                    id="comment-internal"
                                    checked={form.data.is_internal}
                                    onChange={() => form.setData('is_internal', !form.data.is_internal)}
                                    label="تعليق داخلي"
                                />
                                <label htmlFor="comment-internal" className="cursor-pointer text-[12.5px] font-semibold text-[#1c2434]">
                                    تعليق داخلي
                                </label>
                                {/* The consequence in words, live. A switch labelled
                                    "internal" still leaves the reader guessing who
                                    counts as inside. */}
                                <span className={cn(
                                    'text-[11.5px] font-semibold',
                                    form.data.is_internal ? 'text-[#b8902a]' : 'text-[#5b6677]',
                                )}>
                                    {form.data.is_internal ? '— لن تراه الشركة' : '— ستراه الشركة'}
                                </span>
                            </div>
                        ) : (
                            <span className="text-[11.5px] text-[#8a94a6]">سيصل تعليقكم إلى المكتب مباشرة</span>
                        )}

                        <button
                            type="submit"
                            disabled={form.processing || !form.data.body.trim()}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-bold transition-colors',
                                'disabled:cursor-not-allowed disabled:opacity-50',
                                form.data.is_internal
                                    ? 'bg-[#c9a227] text-white hover:bg-[#b8902a]'
                                    : 'bg-[#1e2f54] text-white hover:bg-[#16233f]',
                            )}
                        >
                            <Send className="size-4" />
                            {form.data.is_internal ? 'حفظ الملاحظة' : 'إرسال'}
                        </button>
                    </div>
                </form>
            )}
        </div>
    )
}

function CommentRow({ comment }: { comment: RequestComment }) {
    // A system entry records that something happened; it is not somebody talking,
    // so it does not get a speech bubble.
    if (comment.is_system) {
        return (
            <li className="flex items-start gap-3 px-1">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#eef1f6] text-[#5b6677]">
                    <Stamp className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1 pt-1">
                    <span className="text-[12.5px] text-[#5b6677]">{comment.body}</span>
                    <span className="ms-2 text-[11px] text-[#a8b0be]" dir="ltr">
                        {fmtDateTime(comment.created_at)}
                    </span>
                    {comment.is_internal && (
                        <span className="ms-2 inline-flex items-center gap-1 rounded-full bg-[#f6edd2] px-1.5 py-0.5 text-[10.5px] font-bold text-[#b8902a]">
                            <Lock className="size-2.5" />داخلي
                        </span>
                    )}
                </div>
            </li>
        )
    }

    const fromClient = comment.author.kind === 'client'

    return (
        <li
            className={cn(
                CARD_QUIET,
                'flex items-start gap-3 p-3',
                // The internal note is the one thing on this screen that must never
                // be mistaken for the other: its own fill AND its own edge.
                comment.is_internal && 'border-s-4 border-s-[#c9a227] bg-[#fffdf6]',
            )}
        >
            <span className={cn(
                'grid size-9 shrink-0 place-items-center rounded-full',
                fromClient ? 'bg-[#e6f0fb] text-[#27406f]' : 'bg-[#16233f]/[0.06] text-[#27406f]',
            )}>
                {fromClient ? <Building2 className="size-4" /> : <UserIcon className="size-4" />}
            </span>

            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[13px] font-bold text-[#1c2434]">{comment.author.name}</span>
                    {/* D-11: the company signs in with one shared account, so the
                        named representative is what turns "the company said" into
                        "Ahmed in legal affairs said". */}
                    {comment.author.contact && (
                        <span className="text-[11.5px] text-[#5b6677]">
                            بواسطة {comment.author.contact}
                            {comment.author.position ? ` — ${comment.author.position}` : ''}
                        </span>
                    )}
                    {comment.is_internal && (
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold', T.gold)}>
                            <Lock className="size-2.5" />داخلي — لا تراه الشركة
                        </span>
                    )}
                    <span className="ms-auto text-[11px] text-[#a8b0be]" dir="ltr">
                        {fmtDateTime(comment.created_at)}
                    </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-[#3a4557]">
                    {comment.body}
                </p>
            </div>
        </li>
    )
}
