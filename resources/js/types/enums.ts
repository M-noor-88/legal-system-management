export type UserRole = 'office_manager' | 'secretary' | 'lawyer' | 'accountant' | 'system_admin'

export type ClientType = 'individual' | 'company'
export type ClientStatus = 'active' | 'inactive' | 'suspended'

export type CaseStatus = 'new' | 'active' | 'suspended' | 'completed' | 'closed'
export type CaseType = 'commercial' | 'labor' | 'personal_status' | 'criminal' | 'administrative' | 'real_estate' | 'execution'
export type CaseOutcome = 'won' | 'lost' | 'settled'
export type ClientRole = 'plaintiff' | 'defendant' | 'third_party'
export type PartyRole = 'plaintiff' | 'defendant' | 'third_party' | 'witness' | 'expert'
export type PartyType = 'individual' | 'company'

export type HearingType = 'preliminary' | 'pleading' | 'judgment' | 'appeal' | 'execution'
export type HearingStatus = 'scheduled' | 'completed' | 'cancelled'
export type HearingResult = 'heard' | 'postponed' | 'reserved' | 'judgment_issued'
export type ClientAttendance = 'present' | 'absent' | 'represented'

export type TaskPriority = 'high' | 'medium' | 'low'
export type TaskStatus = 'new' | 'in_progress' | 'completed' | 'overdue'

export type ContractType = 'fixed' | 'percentage' | 'hourly' | 'mixed'
export type ContractStatus = 'pending_approval' | 'active' | 'rejected' | 'completed' | 'cancelled'
export type InstallmentStatus = 'pending' | 'invoiced' | 'paid'

export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue'
export type PaymentMethod = 'bank_transfer' | 'mada' | 'cash' | 'check'

// `HearingReminder` / `TaskReminder` used to live here. They mirrored a dropped
// per-user preference column, never the real pipeline — reminder lead times are
// the `reminder_days` smallint on each hearing/task. See the docblocks on the
// PHP enums of the same name.
