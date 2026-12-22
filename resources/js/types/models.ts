import type {
    CaseOutcome, CaseStatus, CaseType, ClientAttendance,
    ClientRole, ClientStatus, ClientType, ContractStatus,
    ContractType, HearingResult, HearingStatus,
    HearingType, InstallmentStatus, InvoiceStatus, PartyRole,
    PartyType, PaymentMethod, TaskPriority, TaskStatus,
    UserRole,
} from './enums'

export interface User {
    id: string
    name: string
    email: string
    /** D-29 — optional; SMS/WhatsApp need it. */
    phone?: string | null
    role: UserRole
    is_active: boolean
    avatar_path: string | null
    must_change_password: boolean
    last_login_at: string | null
    created_at: string
    updated_at: string
}

export interface Client {
    id: string
    type: ClientType
    name: string
    national_id: string | null
    company_name: string | null
    commercial_reg: string | null
    tax_number: string | null
    authorized_person: string | null
    phone: string
    email: string
    city: string
    status: ClientStatus
    portal_active: boolean
    email_enabled: boolean
    whatsapp_enabled: boolean
    sms_enabled: boolean
    notes: string | null
    created_at: string
    updated_at: string
}

export interface Court {
    id: number
    name: string
    city: string
}

export interface LegalCase {
    id: string
    case_number: string
    client_id: string
    lawyer_id: string
    court_id: number
    court_division: string | null
    subject: string
    type: CaseType
    client_role: ClientRole
    najiz_case_number: string | null
    najiz_url: string | null
    description: string | null
    status: CaseStatus
    outcome: CaseOutcome | null
    closing_note: string | null
    filed_at: string | null
    closed_at: string | null
    created_at: string
    updated_at: string
    // relations
    client?: Client
    lawyer?: User
    court?: Court
}

export interface CaseParty {
    id: string
    case_id: string
    name: string
    role: PartyRole
    type: PartyType
    phone: string | null
    lawyer_name: string | null
    notes: string | null
    created_at: string
}

export interface CaseNote {
    id: string
    case_id: string
    user_id: string
    content: string
    created_at: string
    author?: User
}

export interface CaseTeam {
    id: string
    case_id: string
    user_id: string
    role_in_case: string | null
    assigned_at: string
    user?: User
}

export interface Document {
    id: string
    case_id: string
    uploaded_by: string | null
    name: string
    // No file_path: the storage path never crosses the wire ($hidden on the model).
    file_type: string | null
    file_size: number | null
    is_client_upload: boolean
    is_shared_with_client: boolean
    created_at: string
    uploader?: User
}

export interface Hearing {
    id: string
    case_id: string
    lawyer_id: string
    court_id: number
    court_division: string | null
    type: HearingType
    scheduled_at: string
    status: HearingStatus
    reminder_days: number
    reminder_sent_at: string | null
    notes: string | null
    created_at: string
    lawyer?: User
    court?: Court
    minutes?: HearingMinutes
    /**
     * Loaded by HearingController::edit(). `filed_at` is not decoration there:
     * the date control is floored by it, mirroring the server rule that a
     * hearing may not be scheduled on or before the case was filed.
     */
    legal_case?: Pick<LegalCase, 'id' | 'case_number' | 'subject' | 'filed_at'> | null
}

export interface HearingMinutes {
    id: string
    hearing_id: string
    result: HearingResult
    client_attendance: ClientAttendance | null
    proceedings: string
    court_decision: string | null
    next_action: string | null
    next_hearing_at: string | null
    created_at: string
}

/** Per-row policy results appended by TaskController::index. */
export interface TaskAbilities {
    update: boolean
    /** Permission *and* state: only a `new` task can be started. */
    start: boolean
    complete: boolean
    delete: boolean
}

export interface Task {
    id: string
    title: string
    case_id: string | null
    /** D-14 — independent of `case_id`; a task may carry both, either or neither. */
    legal_request_id: string | null
    assigned_to: string
    created_by: string
    priority: TaskPriority
    status: TaskStatus
    /** Calendar date — read it with the helpers in `@/lib/dates`, never `new Date()`. */
    due_date: string
    reminder_days: number
    /** Instant (UTC) the due-date reminder was dispatched; null until it fires. */
    reminder_sent_at?: string | null
    description: string | null
    created_at: string
    assignee?: Pick<User, 'id' | 'name'> | null
    creator?: Pick<User, 'id' | 'name'> | null
    case?: Pick<LegalCase, 'id' | 'case_number' | 'subject' | 'status'> | null
    /** Snake-cased on the wire: Eloquent snake-cases relation keys in toArray(). */
    legal_request?: Pick<LegalRequest, 'id' | 'request_number' | 'subject' | 'status'> | null
    can?: TaskAbilities
}

/* ── Advisory — corporate legal management ─────────────────────────────────── */

/** A named person inside a client company. Reference data, not a login (D-11). */
export interface ClientContact {
    id: string
    client_id: string
    name: string
    position: string | null
    phone: string | null
    email: string | null
    is_primary: boolean
}

/** A member of the firm's standing legal team for a company. */
export interface ClientLegalTeamMember {
    id: string
    client_id: string
    user_id: string
    role_in_team: string | null
    created_at?: string
    user?: Pick<User, 'id' | 'name' | 'role'> | null
}

/**
 * A company as the ADVISORY index sees it: the client row plus the risk
 * indicators computed as correlated subqueries in the same statement.
 * `legal_team_count` is Eloquent's own alias for withCount('legalTeam').
 */
export interface AdvisoryCompanyRow extends Client {
    contacts_count: number
    legal_team_count: number
    open_requests_count: number
    overdue_requests_count: number
    /** Instant of the most recent request, or null when there has been none. */
    last_request_at: string | null
    /** Only the primary representative is loaded for the list. */
    contacts?: Pick<ClientContact, 'id' | 'client_id' | 'name' | 'position'>[]
    can?: { manage: boolean }
}

/** The one-row roll-up behind the company file's banners and overview. */
export interface AdvisoryCompanySummary {
    requestsTotal: number
    requestsOpen: number
    requestsOverdue: number
    requestsUnassigned: number
    casesTotal: number
    contactsTotal: number
    teamTotal: number
    documentsTotal: number
    /** S6 — excludes archived contracts, which are out of service. */
    contractsTotal: number
    contractsExpiring: number
    /** S6 — open + overdue only; a closed obligation is not a count of work. */
    obligationsTotal: number
    obligationsOverdue: number
}

/* ── Company contracts (S6, D-08) ─────────────────────────────────────────── */

/**
 * The client company's OWN contract — the record half of the advisory unit, as
 * opposed to the request, which is the work half.
 *
 * Not to be confused with `FeeContract`, which is the firm's engagement contract
 * WITH this client. Same word, opposite direction (D-16).
 */
export interface AdvisoryContract {
    id: string
    contract_number: string
    client_id: string
    title: string
    /**
     * Admin-managed master data (`lookups.advisory_contract_type`) — a plain key.
     * Nullable: a record created from a review starts unclassified and the office
     * fills it in while reading the document (D-08).
     */
    type: string | null
    counterparty: string | null
    /**
     * Code-owned `AdvisoryContractStage` enum — read it through `lib/advisory.ts`.
     * Three of the six are computed and never offered in a form; see
     * `isDerivedStage`.
     */
    stage: string
    /** Calendar dates — read them with the helpers in `@/lib/dates`, never `new Date()`. */
    start_date: string | null
    end_date: string | null
    renewal_date: string | null
    reminder_days: number
    notes: string | null
    created_at: string
    updated_at?: string
    // relations
    client?: Pick<Client, 'id' | 'name' | 'company_name' | 'type'> | null
    requests_count?: number
    can?: AdvisoryContractAbilities
}

/** A file never crosses the wire as a path — only as a name, a size and a URL. */
export interface AdvisoryContractFile {
    name: string | null
    size: number | null
    download_url: string
}

export interface AdvisoryContractAbilities {
    update: boolean
    /** Archiving IS the delete — refused while a review is still running. */
    archive: boolean
    /** Draft ⟶ signed in one click. False on every other stage: the server
     *  refuses the shortcut outside `draft`, so the button must not appear. */
    sign?: boolean
    manageFile?: boolean
    createRequest?: boolean
    viewCompany?: boolean
}

/** One row of a contract's review history — the hero of the contract page. */
export interface ContractReview {
    id: string
    request_number: string
    subject: string
    status: string
    assigned_to: string | null
    due_date: string | null
    created_at: string
    assignee?: Pick<User, 'id' | 'name'> | null
}

/* ── Obligations (S6, D-13) ───────────────────────────────────────────────── */

export interface Obligation {
    id: string
    client_id: string
    advisory_contract_id: string | null
    responsible_user_id: string | null
    title: string
    /** Admin-managed master data (`lookups.obligation_type`) — a plain key. */
    type: string
    /** Calendar date. */
    due_date: string
    /** Code-owned `ObligationStatus`; `overdue` is computed by a nightly sweep. */
    status: string
    reminder_days: number
    /** Code-owned `ObligationRecurrence`. Closing a recurring one opens the next. */
    recurrence: string
    recurrence_until: string | null
    completed_at: string | null
    /** Set once the reminder for this cycle has gone out; cleared on a new one. */
    reminder_sent_at?: string | null
    /** 🔴 Office-internal. Never present in a portal payload — the server does
     *  not even select the column. */
    notes: string | null
    created_at: string
    // relations
    client?: Pick<Client, 'id' | 'name' | 'company_name' | 'type'> | null
    /** 🔴 Office-internal, same as `notes`. */
    responsible?: Pick<User, 'id' | 'name'> | null
    /** The list ships three columns; the record page ships two more. Optional
     *  rather than required, so neither payload has to lie about the other. */
    contract?:
        | (Pick<AdvisoryContract, 'id' | 'contract_number' | 'title'>
            & Partial<Pick<AdvisoryContract, 'stage' | 'end_date'>>)
        | null
    can?: ObligationAbilities
}

export interface ObligationAbilities {
    /** `viewAny` opens the list, `view` opens one record — a role may hold the
     *  first without the second, so the row link is gated on this. */
    view?: boolean
    update: boolean
    /** Closing is where recurrence fires, so it is a `manage` act. */
    complete: boolean
    cancel: boolean
    /** Detail page only — the two files a company has (D-11). */
    viewCompany?: boolean
    viewContract?: boolean
}

/** What a company sees of its own obligations — deliberately less (ق-6). */
export interface PortalObligation {
    id: string
    title: string
    type: string
    due_date: string | null
    status: string
    recurrence: string
}

/** What a company sees of its own contracts. */
export interface PortalCompanyContract {
    id: string
    contract_number: string
    title: string
    type: string | null
    counterparty: string | null
    stage: string
    start_date: string | null
    end_date: string | null
    renewal_date: string | null
    file: AdvisoryContractFile | null
}

/**
 * Which transitions/actions the *server* granted on this row. Never re-derive
 * these in the page — the controller already resolved permission, data scope
 * and the D-05 state machine together.
 */
export interface LegalRequestAbilities {
    update: boolean
    assign: boolean
    /** in_progress → under_review. Permission *and* state. */
    submit: boolean
    /** under_review → completed. Requires `advisory.requests.approve`. */
    approve: boolean
    /** under_review → in_progress, with a mandatory reason. */
    reject: boolean
    cancel: boolean
    /**
     * Opens the conversion FORM — never a transition. Requires
     * `advisory.requests.convert`, a null `case_id`, and a status the enum lets
     * reach `converted` (in_progress or completed).
     */
    convert: boolean
    /** under_review → pending_client. Needs `approve`, the flag, AND a live portal. */
    sendToClient?: boolean
    comment?: boolean
    /** Whether the internal/external switch is offered at all. Never true on the portal. */
    commentInternal?: boolean
    /** False once converted/cancelled: only internal notes may still be written. */
    commentPublic?: boolean
    attach?: boolean
    /** Publish or delete an attachment — `advisory.requests.update`. */
    manageAttachments?: boolean
    /** Publishing a file to the company — false once converted/cancelled (withdrawing stays allowed). */
    shareAttachments?: boolean
    /** Detail screen only — may this viewer open the client's LEGAL file? */
    viewCompany?: boolean
}

/**
 * One entry in a request's timeline (D-12), already shaped by the server.
 *
 * `author.kind` replaces the raw morph: `author_type` holds a PHP class name,
 * which tells the browser nothing and an attacker something.
 */
export interface RequestComment {
    id: string
    body: string
    /** 🔴 Never true in any portal payload — the server filters in SQL. */
    is_internal: boolean
    /** Generated by a status change rather than typed by a person. */
    is_system: boolean
    created_at: string
    author: {
        kind: 'staff' | 'client' | 'system'
        name: string
        /** Which representative inside the company wrote it (D-11). */
        contact: string | null
        position: string | null
    }
}

/** A file on a request. `file_path` deliberately never crosses the wire. */
export interface RequestAttachment {
    id: string
    name: string
    file_type: string | null
    file_size: number
    /** Internal by default — the office publishes explicitly (D-10). */
    is_internal: boolean
    uploader: string
    is_client_upload: boolean
    created_at: string
    download_url: string
}

export interface LegalRequest {
    id: string
    request_number: string
    client_id: string
    contact_id: string | null
    /** Admin-managed master data (`lookups.legal_request_type`) — a plain key. */
    type: string
    /** Admin-managed master data (`lookups.task_priority`) — a plain key. */
    priority: string
    /** Code-owned `LegalRequestStatus` enum — read it through `lib/advisory.ts`. */
    status: string
    /** `staff` | `portal`. */
    source: string
    subject: string
    description: string | null
    /** Free text on purpose — departments differ from one company to the next. */
    requesting_department: string | null
    assigned_to: string | null
    requested_by: string | null
    /** Calendar date — read it with the helpers in `@/lib/dates`, never `new Date()`. */
    due_date: string | null
    expected_days: number | null
    requires_client_approval: boolean
    approved_by: string | null
    approved_at: string | null
    rejection_reason: string | null
    case_id: string | null
    /** The contract this request reviews (D-08) — always set for a review. */
    advisory_contract_id?: string | null
    created_at: string
    updated_at?: string
    // relations
    client?: Pick<Client, 'id' | 'name' | 'company_name' | 'type'> | null
    /** Contact details only come down on the detail screen, hence the Partial. */
    contact?: (Pick<ClientContact, 'id' | 'name' | 'position'> & Partial<Pick<ClientContact, 'phone' | 'email'>>) | null
    assignee?: Pick<User, 'id' | 'name'> | null
    requester?: Pick<User, 'id' | 'name'> | null
    approver?: Pick<User, 'id' | 'name'> | null
    case?: Pick<LegalCase, 'id' | 'case_number' | 'subject'> | null
    tasks_count?: number
    completed_tasks_count?: number
    can?: LegalRequestAbilities
}

export interface FeeContract {
    id: string
    contract_number: string
    client_id: string
    case_id: string | null
    type: ContractType
    amount: string
    tax_inclusive: boolean
    installments_count: number
    status: ContractStatus
    terms: string | null
    /** Set only when the client approved from the portal. */
    client_approved_at: string | null
    /** 'portal' = the client's own approval · 'office' = recorded by staff (see `approver`). */
    approved_via?: 'portal' | 'office' | null
    approved_at?: string | null
    approved_by?: string | null
    approver?: Pick<User, 'id' | 'name'> | null
    rejection_reason: string | null
    created_at: string
    client?: Client
    installments?: ContractInstallment[]
}

export interface ContractInstallment {
    id: string
    contract_id: string
    installment_number: number
    amount_before_tax: string
    tax_amount: string
    total_amount: string
    due_condition: string | null
    due_date: string | null
    status: InstallmentStatus
}

export interface Invoice {
    id: string
    invoice_number: string
    client_id: string
    contract_id: string | null
    installment_id: string | null
    issued_at: string
    due_at: string
    subtotal: string
    tax_amount: string
    total: string
    status: InvoiceStatus
    notes: string | null
    deleted_at: string | null
    created_at: string
    client?: Client
    items?: InvoiceItem[]
    receipts?: Receipt[]
}

export interface InvoiceItem {
    id: number
    invoice_id: string
    description: string
    quantity: string
    unit_price: string
    total: string
    sort_order: number
}

export interface Receipt {
    id: string
    receipt_number: string
    invoice_id: string
    client_id: string
    created_by: string
    amount_collected: string
    payment_method: PaymentMethod
    paid_at: string
    reference_number: string | null
    notes: string | null
    created_at: string
}

export interface PaymentProof {
    id: string
    original_name: string
    file_type: string | null
    file_size: number
    note: string | null
    created_at: string
}

export interface NotificationPreference {
    id: string
    user_id: string
    email_enabled: boolean
    whatsapp_enabled: boolean
    sms_enabled: boolean
}

export interface AppNotification {
    id: string
    type: string
    data: {
        type: string
        title: string
        body: string
        link?: string
    }
    read_at: string | null
    created_at: string
}

export interface OfficeSetting {
    id: number
    office_name: string
    tax_number: string
    address: string | null
    phone: string | null
    email: string | null
    logo_path: string | null
    bank_name: string | null
    bank_iban: string | null
}

export interface PaginatedData<T> {
    data: T[]
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number
    to: number
    prev_page_url: string | null
    next_page_url: string | null
}
