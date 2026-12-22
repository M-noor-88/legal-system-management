import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import TasksIndex from '@/Pages/Tasks/Index'

vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: () => null,
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: 'u-uuid-1', name: 'مدير', role: 'office_manager', is_active: true } },
                flash: {},
                lookups: {
                    task_priority: [
                        { value: 'high', label: 'عالية', color: 'rose' },
                        { value: 'medium', label: 'متوسطة', color: 'amber' },
                        { value: 'low', label: 'منخفضة', color: 'slate' },
                    ],
                },
            },
            url: '/tasks',
        })),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), on: vi.fn(() => vi.fn()) },
    }
})

function makePaginated<T>(items: T[]) {
    return {
        data:          items,
        current_page:  1,
        last_page:     1,
        per_page:      25,
        total:         items.length,
        from:          items.length ? 1 : 0,
        to:            items.length,
        prev_page_url: null,
        next_page_url: null,
    }
}

const sampleTask = {
    id:            'task-uuid-1',
    title:         'تحضير المذكرة القانونية',
    status:        'new' as const,
    priority:      'high' as const,
    due_date:      '2026-07-01',
    case_id:       null,
    legal_request_id: null,
    assigned_to:   'u-uuid-1',
    created_by:    'u-uuid-2',
    reminder_days: 1,
    reminder_sent_at: null,
    description:   '',
    created_at:    '2026-06-01T09:00:00.000000Z',
    assignee:      { id: 'u-uuid-1', name: 'المحامي أحمد' },
    creator:       { id: 'u-uuid-2', name: 'مدير المكتب' },
    case:          null,
    legal_request: null,
    can:           { update: true, start: true, complete: true, delete: true },
}

/** D-14 — the same task, hung off an advisory request instead of a case. */
const requestLinkedTask = {
    ...sampleTask,
    id: 'task-uuid-2',
    legal_request_id: 'lr-uuid-1',
    legal_request: { id: 'lr-uuid-1', request_number: 'LR-0087', subject: 'مراجعة عقد توريد', status: 'in_progress' },
}

const defaultFilters = {
    search: null,
    status: null,
    priority: null,
    assigned_to: null,
    due: null,
    open: null,
    sort: 'due_date',
    dir: 'asc' as const,
    per_page: 25,
}

const authUser = {
    id: 'u-uuid-1',
    name: 'مدير',
    email: 'a@b.sa',
    role: 'office_manager' as const,
    is_active: true,
    avatar_path: null,
    must_change_password: false,
    last_login_at: null,
    created_at: '2026-06-01',
    updated_at: '2026-06-01',
}

const defaultProps = {
    auth: { user: authUser },
    flash: {},
    tasks: makePaginated([sampleTask]),
    filters: defaultFilters,
    users: [
        { id: 'u-uuid-1', name: 'المحامي أحمد' },
    ],
    statuses: [
        { value: 'new',         name: 'جديدة' },
        { value: 'in_progress', name: 'قيد التنفيذ' },
        { value: 'completed',   name: 'مكتملة' },
        { value: 'overdue',     name: 'متأخرة' },
    ],
    statusCounts: { all: 1, new: 1, in_progress: 0, completed: 0, overdue: 0 },
    stats: { total: 1, overdue: 0, dueToday: 0, highOpen: 1 },
    perPageOptions: [15, 25, 50],
    canCreate: true,
}

describe('Tasks/Index', () => {
    it('renders page heading', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getAllByText('المهام').length).toBeGreaterThanOrEqual(1)
    })

    it('renders task row with title', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByText('تحضير المذكرة القانونية')).toBeInTheDocument()
    })

    it('renders priority badge for high priority', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getAllByText('عالية').length).toBeGreaterThanOrEqual(1)
    })

    it('renders status badge for new task', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getAllByText('جديدة').length).toBeGreaterThanOrEqual(1)
    })

    it('renders assignee and creator in the same cell', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getAllByText('المحامي أحمد').length).toBeGreaterThanOrEqual(1)
        // Scoped to the row cell — "مدير المكتب" is also the sidebar role label.
        expect(screen.getByText('أنشأها مدير المكتب')).toBeInTheDocument()
    })

    it('labels a task with no reference rather than leaving the cell blank', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByText('غير مرتبطة بمرجع')).toBeInTheDocument()
    })

    // D-14 — the second line is now "the reference": a case number, or the
    // advisory request number when there is no case.
    it('shows the advisory request number as the reference when there is no case', () => {
        render(<TasksIndex {...defaultProps} tasks={makePaginated([requestLinkedTask])} />)
        expect(screen.getByText('LR-0087')).toBeInTheDocument()
        expect(screen.getByText('مراجعة عقد توريد')).toBeInTheDocument()
        expect(screen.queryByText('غير مرتبطة بمرجع')).not.toBeInTheDocument()
    })

    it('renders the due date without shifting it a day west of UTC', () => {
        render(<TasksIndex {...defaultProps} />)
        // 2026-07-01 must not render as 2026-06-30 regardless of the runner's zone.
        const expected = new Date(2026, 6, 1).toLocaleDateString('ar-SA', {
            year: 'numeric', month: 'short', day: 'numeric',
        })
        expect(screen.getByText(expected)).toBeInTheDocument()
    })

    it('renders create link when canCreate is true', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByRole('link', { name: (name) => name.includes('مهمة جديدة') })).toBeInTheDocument()
    })

    it('hides create link when canCreate is false', () => {
        render(<TasksIndex {...defaultProps} canCreate={false} />)
        expect(screen.queryByRole('link', { name: /مهمة جديدة/ })).not.toBeInTheDocument()
    })

    it('renders the empty state when there are no tasks and no filters', () => {
        render(<TasksIndex {...defaultProps} tasks={makePaginated([])} />)
        expect(screen.getByText('لا توجد مهام بعد')).toBeInTheDocument()
    })

    it('renders a distinct filtered-empty state that echoes the search term', () => {
        render(
            <TasksIndex
                {...defaultProps}
                tasks={makePaginated([])}
                filters={{ ...defaultFilters, search: 'مذكرة' }}
            />,
        )
        expect(screen.getByText('لا نتائج لـ «مذكرة»')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /مسح كل عوامل التصفية/ })).toBeInTheDocument()
    })

    it('renders status tabs with counts', () => {
        render(<TasksIndex {...defaultProps} />)
        const tabs = screen.getAllByRole('tab')
        expect(tabs).toHaveLength(5) // الكل + four statuses
        expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    })

    it('renders priority and due-window filters', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByText('جميع الأولويات')).toBeInTheDocument()
        expect(screen.getByText('أي موعد استحقاق')).toBeInTheDocument()
    })

    it('shows the range and total in the pager', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByText('1–1')).toBeInTheDocument()
    })

    it('hides row actions the server did not grant', () => {
        render(
            <TasksIndex
                {...defaultProps}
                tasks={makePaginated([{ ...sampleTask, can: { update: false, start: false, complete: false, delete: false } }])}
            />,
        )
        expect(screen.queryByRole('button', { name: /إنجاز المهمة/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /بدء تنفيذ المهمة/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /تعديل المهمة/ })).not.toBeInTheDocument()
    })

    it('offers "start" inline on a new task and moves "complete" into the menu', () => {
        render(<TasksIndex {...defaultProps} />)
        expect(screen.getByRole('button', { name: /بدء تنفيذ المهمة/ })).toBeInTheDocument()
        // Only one transition verb sits inline; the other is behind ⋯.
        expect(screen.queryByRole('button', { name: /^إنجاز المهمة/ })).not.toBeInTheDocument()
    })

    it('offers "complete" inline once the task is already in progress', () => {
        render(
            <TasksIndex
                {...defaultProps}
                tasks={makePaginated([{
                    ...sampleTask,
                    status: 'in_progress' as const,
                    can: { update: true, start: false, complete: true, delete: true },
                }])}
            />,
        )
        expect(screen.getByRole('button', { name: /إنجاز المهمة/ })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /بدء تنفيذ المهمة/ })).not.toBeInTheDocument()
    })
})
