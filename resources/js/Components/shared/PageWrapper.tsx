import { motion } from 'framer-motion'
import { pageVariants } from '@/lib/animations'
import { cn } from '@/lib/utils'

interface PageWrapperProps {
  children:   React.ReactNode
  className?: string
}

export function PageWrapper({ children, className }: PageWrapperProps) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className={cn('flex-1 overflow-auto', className)}
    >
      {children}
    </motion.div>
  )
}
