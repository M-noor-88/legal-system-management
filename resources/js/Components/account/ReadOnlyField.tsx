/**
 * A value the account page shows but does not let its owner change — the
 * e-mail, the role, a client's name on the office's file. Laid out like a
 * Field so the grid stays even, but it is text, not a disabled input: a
 * disabled input reads as "temporarily unavailable", this reads as "not yours
 * to edit".
 */
export function ReadOnlyField({ label, value, ltr, note }: {
  label: string
  value: string
  /** E-mail addresses and numbers: left-to-right, still on the reading edge. */
  ltr?: boolean
  note?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[5px]">
      <span className="text-[12.5px] font-bold text-ink-2">{label}</span>
      <span className="flex h-10 min-w-0 items-center rounded-[9px] border border-line-2 bg-surface-2 px-3 text-[13.5px] text-ink">
        <span dir={ltr ? 'ltr' : undefined} className="truncate">{value}</span>
      </span>
      {note && <span className="text-[12px] text-subtle">{note}</span>}
    </div>
  )
}
