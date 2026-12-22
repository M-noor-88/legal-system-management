<p align="center">
  <img src="docs/banner.svg" alt="Legal Case Management System" width="100%">
</p>

<p align="center">
  <b>A case, advisory and finance management system for Saudi law firms.</b><br>
  It covers clients, cases, hearings, corporate legal requests, contracts, invoicing and collection, with a separate portal for the firm's clients.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/PHP-8.2-777BB4?logo=php&logoColor=white" alt="PHP 8.2">
  <img src="https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white" alt="Laravel 12">
  <img src="https://img.shields.io/badge/PostgreSQL-15+-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL 15+">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5_strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5 strict">
  <img src="https://img.shields.io/badge/Inertia-2-9553E9?logo=inertia&logoColor=white" alt="Inertia 2">
  <img src="https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind v4">
  <img src="https://img.shields.io/badge/UI-Arabic_(RTL)-c9a227" alt="Arabic RTL interface">
</p>

---

## 📊 By the numbers

<table>
<tr>
<td align="center"><h3>205</h3>routes</td>
<td align="center"><h3>65</h3>migrations</td>
<td align="center"><h3>69</h3>permissions</td>
<td align="center"><h3>21</h3>data-integrity rules</td>
</tr>
<tr>
<td align="center"><h3>400+</h3>PHP files</td>
<td align="center"><h3>320</h3>TS / TSX files</td>
<td align="center"><h3>668</h3>frontend tests</td>
<td align="center"><h3>2</h3>separate audiences<br><sub>staff and clients</sub></td>
</tr>
</table>

## 🧩 The problem

A law firm has to keep three kinds of work in step:

- **Litigation:** cases, parties, hearings, minutes, and the tasks that follow each hearing.
- **Corporate legal services:** requests from client companies, contract reviews, renewal dates and recurring obligations.
- **Finance:** fee contracts, installments, tax invoices and receipts.

When these live in separate files, a missed hearing, an expired contract or an unbilled installment is easy to overlook. This system connects them, and gives clients their own view of their work.

<p align="center">
  <img src="docs/diagrams/business-cycle.svg" alt="Business cycle: a client leads to cases, hearings and tasks; a company file leads to legal requests, contracts and obligations; fee contracts lead to installments, invoices and receipts. A legal request can be converted into a case" width="100%">
</p>

## 🗂️ Modules

| | Area | What's inside |
|---|---|---|
| ⚖️ | **Cases** | Parties, team, notes, documents, transfer between lawyers, closure with an outcome |
| 📅 | **Hearings** | Schedule, minutes, next hearing and follow-up tasks recorded in one step, reminders |
| ✅ | **Tasks** | Linked to a case or a legal request, with priorities, reminders and overdue tracking |
| 🏢 | **Corporate advisory** | Company legal file, legal requests with approvals, contract register, recurring obligations |
| 💰 | **Finance** | Fee contracts, VAT-aware installments, tax invoices with a ZATCA Phase 1 QR code, receipts, payment proofs |
| 🤝 | **Client portal** | Clients follow cases and hearings, approve contracts, view invoices and submit legal requests |
| 📈 | **Reports** | Financial, management and advisory reports |
| 🔔 | **Notifications** | In-app, e-mail, SMS and WhatsApp, based on each recipient's preferences |
| 🛡️ | **Administration** | Roles and permission matrix, sessions and devices, master data, audit log |

## 🏗️ Architecture

<p align="center">
  <img src="docs/diagrams/architecture.svg" alt="Architecture: the staff app and client portal call separate Laravel routes, pass access control and reach thin controllers, which call domain services. Services write to PostgreSQL and private storage, and raise events that are queued after commit" width="100%">
</p>

### Design decisions that matter

| Decision | Why it matters |
|---|---|
| **Domain services, thin controllers.** Business rules live in `app/Domain/<Area>` | A rule has one home, whether staff or a client triggers it |
| **Explicit state machines.** Core statuses declare their allowed transitions in the enum itself | An illegal move is refused with a clear message instead of corrupting data |
| **Lock, re-read, then write.** Critical state changes take a row lock and check the locked copy | Two people clicking "approve" together cannot both succeed |
| **Safe document numbers.** A PostgreSQL advisory lock per series, a unique index, and a retry on conflict | Concurrent requests cannot end up sharing an invoice or case number |
| **Events after commit.** Notifications are released only when the transaction succeeds | Nobody is notified about something that was rolled back |
| **Row visibility fails closed.** Queries are scoped to `all`, `own` or nothing | A missing permission returns no rows, never every row |
| **No privilege escalation.** Non-super administrators can grant only what their own role holds | Managing users is not a route to more access |
| **Integrity rules as code.** `php artisan integrity:check` runs 21 read-only rules over live data | Mismatched ledgers, broken links and missing files are found before users find them |
| **Sellable modules.** One flag turns the advisory module off across routes, permissions, UI and schedules | One codebase serves different firms, on an identical database schema |

### Legal request lifecycle

The states below come directly from [`LegalRequestStatus`](app/Enums/LegalRequestStatus.php). A rejected review goes back for rework; it does not end the request.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> New
    New --> InProgress: assign
    New --> Cancelled
    InProgress --> UnderReview: submit for review
    InProgress --> Converted: becomes a case
    InProgress --> Cancelled
    UnderReview --> PendingClient: client approval needed
    UnderReview --> Completed: approved
    UnderReview --> InProgress: returned
    PendingClient --> Completed: client approves
    PendingClient --> InProgress: client returns it
    Completed --> Converted: becomes a case
    Converted --> [*]
    Cancelled --> [*]
```

### Registering a payment

One receipt can settle an invoice, its installment and the whole contract. It all happens in a single transaction.

```mermaid
sequenceDiagram
    actor A as Accountant
    participant S as ReceiptService
    participant DB as PostgreSQL
    participant Q as Queue
    A->>S: Register receipt
    S->>DB: BEGIN, lock invoice
    S->>DB: Allocate number, insert receipt
    S->>DB: Recalculate invoice status
    opt Invoice fully paid
        S->>DB: Lock contract, settle installment
        S->>DB: Complete contract if nothing is unpaid
    end
    S->>DB: COMMIT
    S-->>Q: PaymentReceived
    Q-->>A: Notify accountant and client
```

### Core data model

A simplified view of the main relationships:

```mermaid
erDiagram
    CLIENT ||--o{ LEGAL_CASE : has
    CLIENT ||--o{ LEGAL_REQUEST : submits
    CLIENT ||--o{ ADVISORY_CONTRACT : owns
    CLIENT ||--o{ FEE_CONTRACT : signs
    CLIENT ||--o{ OBLIGATION : must_meet
    LEGAL_CASE ||--o{ HEARING : schedules
    HEARING ||--o| HEARING_MINUTES : records
    LEGAL_CASE ||--o{ DOCUMENT : contains
    LEGAL_CASE |o--o{ TASK : needs
    LEGAL_REQUEST |o--o{ TASK : needs
    LEGAL_CASE |o--o{ LEGAL_REQUEST : linked_to
    ADVISORY_CONTRACT |o--o{ LEGAL_REQUEST : reviewed_by
    ADVISORY_CONTRACT |o--o{ OBLIGATION : creates
    LEGAL_CASE |o--o{ FEE_CONTRACT : billed_by
    FEE_CONTRACT ||--o{ INSTALLMENT : split_into
    INSTALLMENT |o--o{ INVOICE : billed_as
    INVOICE ||--o{ RECEIPT : settled_by
```

## 🔐 Security

- **Separate audiences:** staff and clients use different guards, tables, login routes and password-reset tokens.
- **Dynamic roles:** administrators compose roles from a closed permission catalog. Permissions can be limited to a user's own records.
- **Confidential by default:** request attachments start as internal, and internal comments are excluded in the SQL query before they can reach the portal.
- **Private files:** legal documents have no public URL. Each download goes through an authorization check.
- **Account protection:** separate login limits per e-mail and per IP, forced change of passwords set by someone else, and immediate sign-out of deactivated accounts.
- **Audit trail:** changes to key records and sensitive account and role actions are logged with the person who made them.

## 🧭 How it was built

The project was planned before it was coded, and it kept being re-planned as it grew.

<p align="center">
  <img src="docs/diagrams/build-process.svg" alt="Process: business analysis, design, decisions and roadmap, build by section, automated checks, then human review whose findings become new decisions" width="100%">
</p>

1. **Understand the work.** The firm's scenarios, roles and entities were written down first, from opening a case to collecting the last installment.
2. **Design before code.** This stage produced the ERD, status lifecycles and HTML mockups of the main screens.
3. **Record decisions with their reasons.** Each significant choice has an ID, and code comments refer to it (for example, `D-06` for document numbering).
4. **Build in sections.** A hardening roadmap split the work into ordered sections covering integrity, accounts, litigation, finance and advisory.
5. **Turn mistakes into checks.** Recurring risks became state tables, integrity rules and tests.

**The human role** was business analysis, architecture, trade-offs, scope, review and acceptance. AI-assisted tools supported parts of the implementation within those decisions.

## 🔍 For reviewers: start here

| Look at | Why |
|---|---|
| [`app/Domain/Finance/Services`](app/Domain/Finance/Services) | Installment rounding, invoicing and the payment cascade |
| [`LegalRequestService`](app/Domain/Advisory/Services/LegalRequestService.php) | Request workflow and atomic conversion to a case |
| [`NumberGenerator`](app/Domain/Cases/Services/NumberGenerator.php) | Concurrency-safe document numbering |
| [`app/Support/Integrity`](app/Support/Integrity) | Business invariants written as executable checks |
| [`app/Support/Rbac`](app/Support/Rbac) | Permission catalog and privilege-escalation guard |
| [`ScopedVisibility`](app/Models/Concerns/ScopedVisibility.php) | Row-level access that fails closed |
| [`useUnreadCount`](resources/js/lib/useUnreadCount.ts) | Adaptive polling, coordinated between browser tabs |

## 📁 Repository layout

```
.
├── app/
│   ├── Domain/            # Business services: Cases, Hearings, Tasks, Finance, Advisory, Auth, …
│   ├── Support/           # Integrity, state machines, locks, RBAC, audit, feature flags
│   ├── Http/              # Thin controllers (staff + portal) and middleware
│   ├── Models/ Policies/ Enums/
│   └── Events/ Listeners/ Jobs/ Notifications/ Console/
├── database/
│   ├── migrations/        # PostgreSQL schema
│   └── seeders/Demo/      # A complete fictional law firm
├── resources/js/
│   ├── Pages/             # Inertia pages
│   ├── Components/        # ui · shared · domain components
│   ├── lib/ types/        # Hooks, helpers and TypeScript types
│   └── __tests__/         # Vitest + React Testing Library
├── routes/                # web.php · portal.php · console.php (schedule)
└── docs/                  # Images used in this README
```

## 🚀 Run it locally

You need PHP 8.2+, Composer, Node.js 20.19+ (or 22.12+) and PostgreSQL 15+.

```bash
composer install && npm install
cp .env.example .env
php artisan key:generate
```

Create a PostgreSQL database named `legal_system`, then edit `.env`:

```dotenv
DB_USERNAME=postgres
DB_PASSWORD=your-local-password
SESSION_SECURE_COOKIE=false   # local http only; keep true on a server
DEMO_GUIDE=true               # optional: enables the /guide page
```

```bash
php artisan migrate:fresh --seeder=FullDemoSeeder   # erases that database, then loads the demo firm
composer run dev                                    # Laravel, queue, logs and Vite
```

`composer run dev` includes the Laravel Pail log viewer, which does not run on native Windows. There, run `php artisan serve`, `php artisan queue:listen` and `npm run dev` in separate terminals.

With `DEMO_GUIDE=true`, open `/guide` for the demo accounts and a walkthrough. These accounts are for local demos only; never load the demo data on a production server.

```bash
npm test                      # frontend tests
npm run typecheck             # TypeScript, strict mode
php artisan integrity:check   # business rules against the current data
```

---

<sub>All names, companies, identifiers and figures in the demo data are fictional.</sub>
