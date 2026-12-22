import { useEffect } from 'react'
import { usePage } from '@inertiajs/react'
import type { PageProps } from '@/types/inertia'
import { notify } from '@/lib/notify'

/**
 * Surfaces Laravel flash messages (`->with('success'|'error', ...)`) as toasts.
 * Call once from each layout (AppLayout now; PortalLayout in Sprint 8).
 * Keyed on the message values so it fires once per redirect that carries a flash.
 */
export function useFlashToast(): void {
  const { flash } = usePage<PageProps>().props

  useEffect(() => {
    if (flash?.success) notify.success(flash.success)
    if (flash?.error)   notify.error(flash.error)
  }, [flash?.success, flash?.error])
}
