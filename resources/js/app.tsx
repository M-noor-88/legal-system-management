import { createInertiaApp } from '@inertiajs/react'
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers'
import { MotionConfig } from 'framer-motion'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'

createInertiaApp({
    title: (title) => `${title} — نظام إدارة القضايا`,

    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob('./Pages/**/*.tsx'),
        ),

    setup({ el, App, props }) {
        document.documentElement.setAttribute('dir', 'rtl')
        document.documentElement.setAttribute('lang', 'ar')

        const root = createRoot(el)
        root.render(
            // `reducedMotion="user"` makes every Framer Motion animation in the
            // app honour the OS "reduce motion" setting — transforms collapse to
            // an instant state while opacity still cross-fades. Set once here so
            // individual pages never have to remember it.
            <MotionConfig reducedMotion="user">
                <App {...props} />
                <Toaster
                    position="bottom-left"
                    dir="rtl"
                    richColors
                    closeButton
                    duration={4000}
                />
            </MotionConfig>,
        )
    },

    progress: {
        color: '#c9a227',
    },
})
