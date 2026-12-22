import type { User } from './models'

declare module '@inertiajs/core' {
    interface PageProps {
        auth: {
            user: (User & {
                role: string
                /** The role's admin-editable display label (null on an old cache entry). */
                role_label?: string | null
                permissions?: Record<string, 'all' | 'own'>
                is_super?: boolean
            }) | null
            client?: { id: string; name: string; email: string } | null
        }
        flash: {
            success?: string
            error?: string
        }
        /**
         * Which sellable modules this deployment has, module => on (see
         * lib/features.ts). Absent means "everything is on".
         */
        features?: Record<string, boolean>
        /** Admin-editable master data, group => ordered options (see lib/lookups.ts). */
        lookups?: Record<string, { value: string; label: string; color?: string | null }[]>
        /**
         * The unread badge count, refreshed on every navigation.
         *
         * The notification LIST is deliberately NOT a shared prop — it loads from
         * `/notifications` when the bell is opened (see lib/useNotificationList.ts).
         */
        unreadCount?: number
    }
}

export type { PageProps } from '@inertiajs/core'
