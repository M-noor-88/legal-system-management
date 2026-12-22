import type { Variants } from 'framer-motion'

export const pageVariants: Variants = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: 'easeOut' } },
    exit:    { opacity: 0, y: -4, transition: { duration: 0.15 } },
}

export const cardVariants: Variants = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
}

export const containerVariants: Variants = {
    animate: { transition: { staggerChildren: 0.06 } },
}

export const modalVariants: Variants = {
    initial: { opacity: 0, scale: 0.96, y: 8 },
    animate: {
        opacity: 1, scale: 1, y: 0,
        transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
    },
    exit: { opacity: 0, scale: 0.96, y: 4, transition: { duration: 0.15 } },
}

export const sidebarVariants: Variants = {
    open:   { width: 256, transition: { duration: 0.25 } },
    closed: { width: 64,  transition: { duration: 0.25 } },
}

export const badgePop: Variants = {
    initial: { scale: 0, opacity: 0 },
    animate: {
        scale: 1, opacity: 1,
        transition: { type: 'spring', stiffness: 500, damping: 25 },
    },
}
