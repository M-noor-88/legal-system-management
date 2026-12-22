import type { CaseStatus } from '@/types/enums'
import { StatusBadge } from '@/Components/ui/StatusBadge'

interface CaseStatusBadgeProps {
  status:    CaseStatus
  className?: string
}

export function CaseStatusBadge({ status, className }: CaseStatusBadgeProps) {
  return <StatusBadge status={status} className={className} />
}
