import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { router } from '@inertiajs/react'
import { motion, AnimatePresence } from 'framer-motion'
import Sidebar from '@/Components/shared/Sidebar'
import { AppHeader } from '@/Components/shell/AppHeader'
import { CommandPalette } from '@/Components/shell/CommandPalette'
import { Ornament } from '@/Components/shell/Ornament'
import { useFlashToast } from '@/lib/useFlashToast'
import { pageVariants } from '@/lib/animations'
import { DESKTOP_QUERY, useMediaQuery } from '@/lib/useMediaQuery'
import { cn } from '@/lib/utils'

interface AppLayoutProps {
  children: ReactNode
  /** Optional last crumb in the header (the section and page come from the URL). */
  title?: string
}

const COLLAPSED_KEY = 'lcms.sidebar.collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

/**
 * The staff shell, shared by every staff page.
 *
 * Owns the state the sidebar, header and search share: the remembered rail
 * collapse (desktop), the drawer (below `lg`), and the Ctrl+K palette. Global
 * keys: Ctrl/⌘+K search · «/» search · «[» collapse the sidebar · Esc closes
 * the drawer. The single-key shortcuts never fire while the user is typing.
 */
export default function AppLayout({ children, title }: AppLayoutProps) {
  useFlashToast()

  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
      } catch {
        /* not remembered — still toggles */
      }
      return next
    })
  }, [])

  const toggleSidebar = useCallback(() => {
    if (isDesktop) toggleCollapsed()
    else setDrawerOpen((open) => !open)
  }, [isDesktop, toggleCollapsed])

  const closeSearch = useCallback(() => setSearchOpen(false), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  // Growing past the breakpoint leaves no drawer to be open.
  useEffect(() => {
    if (isDesktop) setDrawerOpen(false)
  }, [isDesktop])

  // A navigation closes the drawer and the palette.
  useEffect(() => {
    if (typeof router.on !== 'function') return
    return router.on('navigate', () => {
      setDrawerOpen(false)
      setSearchOpen(false)
    })
  }, [])

  // Read inside the key handler without re-binding it on every change.
  const state = useRef({ isDesktop, drawerOpen, searchOpen })
  state.current = { isDesktop, drawerOpen, searchOpen }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Ctrl/⌘+K — `code` too, so it works on an Arabic keyboard layout.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K' || e.code === 'KeyK')) {
        e.preventDefault()
        setSearchOpen((open) => !open)
        return
      }

      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || state.current.searchOpen) return

      if (e.key === 'Escape' && state.current.drawerOpen) {
        setDrawerOpen(false)
        return
      }

      if (isTyping(e.target)) return

      if (e.key === '/' || e.code === 'Slash') {
        e.preventDefault()
        setSearchOpen(true)
      } else if ((e.key === '[' || e.code === 'BracketLeft') && state.current.isDesktop) {
        e.preventDefault()
        toggleCollapsed()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [toggleCollapsed])

  return (
    <div className="flex min-h-screen bg-canvas" dir="rtl">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-[13px] focus:font-bold focus:text-white"
      >
        تخطَّ إلى المحتوى
      </a>

      <Sidebar
        collapsed={collapsed}
        isDesktop={isDesktop}
        drawerOpen={drawerOpen}
        onToggleCollapsed={toggleCollapsed}
        onCloseDrawer={closeDrawer}
      />

      {!isDesktop && (
        <div
          aria-hidden="true"
          onClick={closeDrawer}
          className={cn(
            'fixed inset-0 z-40 bg-navy-950/45 transition-opacity duration-200 motion-reduce:transition-none',
            drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col" inert={!isDesktop && drawerOpen}>
        <AppHeader
          isDesktop={isDesktop}
          sidebarCollapsed={collapsed}
          drawerOpen={drawerOpen}
          onToggleSidebar={toggleSidebar}
          onOpenSearch={() => setSearchOpen(true)}
          title={title}
        />

        <main id="main-content" tabIndex={-1} className="relative flex-1 focus:outline-none">
          <Ornament tone="navy" className="ornament-corner absolute inset-x-0 top-0 h-[380px]" />
          <div className="relative z-[1]">
            <AnimatePresence mode="wait">
              <motion.div
                key={typeof window !== 'undefined' ? window.location.pathname : 'page'}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <CommandPalette open={searchOpen} onClose={closeSearch} />
    </div>
  )
}
