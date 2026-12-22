/**
 * What the client portal receives — hand-shaped by the server
 * (App\Support\Portal\PortalShapes), never raw models. A field that is not
 * declared here does not cross the wire: a case's description and closing
 * note, a hearing's notes and reminder settings, a receipt's notes and author.
 */
import type { InvoiceStatus } from './enums'

export interface PortalNamed {
    id: number | string
    name: string
}

export interface PortalCase {
    id: string
    case_number: string
    subject: string
    type: string | null
    type_label: string | null
    status: string
    status_label: string
    outcome_label: string | null
    court: PortalNamed | null
    court_division: string | null
    lawyer_name: string | null
    najiz_case_number: string | null
    filed_at: string | null
    closed_at: string | null
}

export interface PortalCaseRow extends PortalCase {
    hearings_count: number
    shared_documents_count: number
}

export interface PortalCaseRef {
    id: string
    case_number: string
    subject: string
}

export interface PortalHearing {
    id: string
    scheduled_at: string | null
    type: string | null
    type_label: string | null
    status: string
    status_label: string
    /** Only for a sitting that has been held. */
    result_label: string | null
    court: PortalNamed | null
    court_division: string | null
    legal_case: PortalCaseRef | null
}

export interface PortalDocument {
    id: string
    name: string
    file_type: string | null
    file_size: number | null
    is_client_upload: boolean
    created_at: string | null
    case: PortalCaseRef | null
}

export interface PortalCaseDetail extends PortalCase {
    hearings: PortalHearing[]
    documents: PortalDocument[]
}

export interface PortalInvoiceRow {
    id: string
    invoice_number: string
    issued_at: string | null
    due_at: string | null
    total: string
    paid_total: string | null
    status: InvoiceStatus
}

export interface PortalReceipt {
    id: string
    receipt_number: string
    amount_collected: string
    paid_at: string | null
    payment_method: string | null
    payment_method_label: string | null
}

export interface PortalInvoiceItem {
    id: number
    description: string
    quantity: string
    unit_price: string
    total: string
}

export interface PortalInvoiceDetail {
    id: string
    invoice_number: string
    issued_at: string | null
    due_at: string | null
    subtotal: string
    tax_amount: string
    total: string
    status: InvoiceStatus
    notes: string | null
    contract: { id: string; contract_number: string } | null
    items: PortalInvoiceItem[]
    receipts: PortalReceipt[]
}

export interface PortalPendingContract {
    id: string
    contract_number: string
    amount: string
    total_billable: string | null
    case: { id: string; case_number: string } | null
}
