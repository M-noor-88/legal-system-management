/**
 * The list pages' table — a real `<table>` on a desk, a stack of cards under
 * 760px where every cell prints its column name from `data-l` above its value.
 * One set of classes so the clients, cases and hearings lists fold identically.
 *
 * Every class is written out in full: Tailwind finds classes by scanning the
 * source text, so a breakpoint prefix built by string interpolation would
 * never be generated.
 */

export const LIST_TABLE = 'w-full border-collapse text-[13px] max-[760px]:block'

export const LIST_THEAD = 'max-[760px]:hidden'

export const LIST_TH =
  'whitespace-nowrap border-b border-line bg-surface-2 px-3 py-[9px] text-start text-[11.5px] font-bold text-muted first:ps-4 last:pe-4'

export const LIST_TBODY = 'max-[760px]:block'

export const LIST_TR =
  'group/row cursor-pointer max-[760px]:block max-[760px]:border-b max-[760px]:border-line-2 max-[760px]:px-3.5 max-[760px]:py-3 max-[760px]:last:border-b-0'

export const LIST_TD = [
  'border-b border-line-2 px-3 py-3 align-middle first:ps-4 last:pe-4 group-last/row:border-b-0',
  'transition-colors group-hover/row:bg-navy-25',
  'max-[760px]:block max-[760px]:w-full max-[760px]:border-0 max-[760px]:px-0 max-[760px]:py-[3px] max-[760px]:first:ps-0 max-[760px]:last:pe-0',
  'max-[760px]:before:block max-[760px]:before:text-[11px] max-[760px]:before:font-bold max-[760px]:before:text-faint max-[760px]:before:content-[attr(data-l)]',
].join(' ')

/** A row that needs action: a red rule on its start edge (cards: on the card). */
export const LIST_TR_DANGER = 'max-[760px]:shadow-[inset_-3px_0_0_var(--color-danger)]'

/** …and a pale red ground on its cells (table only). */
export const LIST_TD_DANGER =
  'bg-danger-25 group-hover/row:bg-danger-25 first:shadow-[inset_-3px_0_0_var(--color-danger)] max-[760px]:bg-transparent max-[760px]:group-hover/row:bg-transparent max-[760px]:first:shadow-none'

/** The main cell: takes the free width, truncates instead of pushing columns off. */
export const LIST_TD_MAIN = 'w-full max-w-0 min-w-[300px] max-[760px]:max-w-none max-[760px]:min-w-0'
