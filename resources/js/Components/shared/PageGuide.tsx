import { useEffect, useId, useState } from 'react'
import { usePage } from '@inertiajs/react'
import { AnimatePresence, motion } from 'framer-motion'
import { HelpCircle, X, BookOpen } from 'lucide-react'
import { PAGE_GUIDES } from '@/config/pageGuides'

/**
 * In-app page manual — a floating "دليل الصفحة" button that opens a styled modal
 * explaining the current page. Fully self-contained and side-effect-free:
 * content comes from `config/pageGuides.ts`, "seen" state lives in localStorage,
 * and it renders nothing on pages without a guide. Safe to delete entirely.
 *
 * Mounted once per layout (AppLayout + PortalLayout). It reads the active page
 * from `usePage().component`.
 */
const SEEN_PREFIX = 'pageGuide.seen.'

/**
 * `floating` (default) is the corner button the client portal uses; `header`
 * is the staff header's icon button. Same guide, same modal, same "seen" dot.
 */
export function PageGuide({ variant = 'floating' }: { variant?: 'floating' | 'header' }) {
  const component = usePage().component
  const guide = PAGE_GUIDES[component]

  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !guide) return true
    try {
      return window.localStorage.getItem(SEEN_PREFIX + component) === '1'
    } catch {
      return true
    }
  })
  const titleId = useId()

  // Esc closes the guide, as it does every other dialog.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // No guide for this page → render nothing at all.
  if (!guide) return null

  function openGuide() {
    setOpen(true)
    setSeen(true)
    try {
      window.localStorage.setItem(SEEN_PREFIX + component, '1')
    } catch {
      /* localStorage unavailable — ignore, the guide still opens */
    }
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={openGuide}
          aria-label="دليل هذه الصفحة"
          className="relative grid size-[38px] shrink-0 place-items-center rounded-[10px] text-muted transition-colors hover:bg-navy-50 hover:text-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/70"
        >
          <HelpCircle className="size-[18px]" aria-hidden="true" />
          {!seen && (
            <span aria-hidden="true" className="absolute end-2 top-2 size-2 rounded-full bg-gold-500 ring-2 ring-white" />
          )}
        </button>
      ) : (
      <>
      {/*
        Floating help button (bottom-start).

        ⭐ Deliberately small and low. It floats over the end of the page, which
        in RTL is exactly where a list's pager puts its «السابق / التالي» —
        controls the reader needs and the button was covering. Two things keep
        it clear of them: this compact size (≈28px tall, so it reaches ~40px up
        from the viewport floor) and the bottom padding the two layouts reserve
        (`PageShell` pb-12 · `PortalLayout` pb-16). Grow either the padding or
        the button and the other has to follow — they are one measurement.
      */}
      <motion.button
        type="button"
        onClick={openGuide}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.35 }}
        className="fixed bottom-3 left-3 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#27406f]/40 bg-[#16233f]/95 px-3 py-1.5 text-[12px] font-semibold text-white shadow-[0_4px_14px_rgba(22,35,63,0.22)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-[#1e2f54] hover:shadow-[0_8px_20px_rgba(22,35,63,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9a227]/50 focus-visible:ring-offset-2"
        aria-label="دليل هذه الصفحة"
      >
        <HelpCircle className="size-4 text-[#dbb84e]" />
        <span className="hidden sm:inline">دليل الصفحة</span>
        {!seen && (
          <span className="absolute -right-0.5 -top-0.5 flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#c9a227]/70" />
            <span className="relative inline-flex size-2.5 rounded-full bg-[#c9a227] ring-2 ring-white" />
          </span>
        )}
      </motion.button>
      </>
      )}

      {/* Guide modal */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" dir="rtl" role="dialog" aria-modal="true" aria-labelledby={titleId}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-[#0b1220]/55 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_rgba(11,18,32,0.45)]"
            >
              {/* Gradient header */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#16233f] via-[#1e2f54] to-[#27406f] px-6 py-5">
                <div className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.25),transparent_70%)]" />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="absolute left-4 top-4 grid size-8 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="إغلاق"
                >
                  <X className="size-5" />
                </button>
                <div className="relative flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#dbb84e] to-[#b8902a] text-[#16233f] shadow-[0_8px_20px_rgba(201,162,39,0.4)] ring-1 ring-inset ring-white/25">
                    <BookOpen className="size-6" />
                  </span>
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#dbb84e]">دليل الصفحة</div>
                    <h2 id={titleId} className="text-lg font-extrabold text-white">{guide.title}</h2>
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="overflow-y-auto px-6 py-5">
                <p className="mb-5 text-[14px] leading-relaxed text-[#5b6677]">{guide.intro}</p>
                <ol className="space-y-3.5">
                  {guide.steps.map((step, i) => {
                    const Icon = step.icon
                    return (
                      <li key={i} className="flex gap-3.5">
                        <span className="relative grid size-9 shrink-0 place-items-center rounded-xl bg-[#16233f]/[0.05] text-[#27406f]">
                          <Icon className="size-[18px]" />
                          <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-[#16233f] text-[10px] font-bold text-white">
                            {i + 1}
                          </span>
                        </span>
                        <div className="min-w-0 pt-0.5">
                          <div className="text-[14px] font-bold text-[#1c2434]">{step.title}</div>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-[#5b6677]">{step.body}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-[#eef1f6] bg-[#fafbfd] px-6 py-4">
                <span className="hidden text-[12px] text-[#8a94a6] sm:inline">يمكنك فتح هذا الدليل في أي وقت من زر «دليل الصفحة».</span>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-br from-[#c9a227] to-[#b8902a] px-6 py-2.5 text-sm font-semibold text-[#16233f] transition-all hover:-translate-y-px hover:shadow-[0_6px_18px_rgba(201,162,39,0.4)]"
                >
                  فهمت
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
