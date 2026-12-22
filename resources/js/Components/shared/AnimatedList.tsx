import { motion } from 'framer-motion'
import { containerVariants, cardVariants } from '@/lib/animations'
import { cn } from '@/lib/utils'

export function AnimatedList({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      variants={containerVariants}
      initial="initial"
      animate="animate"
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div variants={cardVariants} className={cn(className)}>
      {children}
    </motion.div>
  )
}
