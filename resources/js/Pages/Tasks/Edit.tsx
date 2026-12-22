import { Head, useForm } from '@inertiajs/react'
import { CheckSquare, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import { TaskForm, type CaseOption, type LegalRequestOption, type TaskFormData } from '@/Components/domain/TaskForm'
import { calendarInput } from '@/lib/dates'
import type { Task, User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  task:          Task
  cases:         CaseOption[]
  legalRequests: LegalRequestOption[]
  users:         Pick<User, 'id' | 'name'>[]
}

export default function TaskEdit({ task, cases, legalRequests, users }: Props) {
  const { data, setData, put, processing, errors, isDirty } = useForm<TaskFormData>({
    title:            task.title,
    case_id:          task.case_id ?? '',
    legal_request_id: task.legal_request_id ?? '',
    assigned_to:      task.assigned_to,
    priority:         task.priority,
    // Calendar date, already `Y-m-d` on the wire — normalised rather than fed
    // through `new Date(...).toISOString()`, which shifts the day.
    due_date:         calendarInput(task.due_date),
    reminder_days:    task.reminder_days,
    description:      task.description ?? '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put(`/tasks/${task.id}`)
  }

  return (
    <AppLayout>
      <Head title={`تعديل — ${task.title}`} />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'المهام', href: '/tasks' },
              { label: task.title, href: `/tasks/${task.id}` },
              { label: 'تعديل' },
            ]}
          />

          <PageHead
            icon={<CheckSquare className="size-6" />}
            title="تعديل المهمة"
            subtitle={task.case
              ? `مهمة على القضية ${task.case.case_number}`
              : task.legal_request
                ? `مهمة على الطلب ${task.legal_request.request_number}`
                : 'مهمة إدارية غير مرتبطة بمرجع'}
          />

          <TaskForm
            data={data}
            errors={errors}
            processing={processing}
            cases={cases}
            legalRequests={legalRequests}
            users={users}
            dirty={isDirty}
            onChange={setData}
            onSubmit={submit}
            submitLabel="حفظ التعديلات"
            submitIcon={<Save className="size-4" />}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
