import { Head, useForm } from '@inertiajs/react'
import { CheckSquare, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { Breadcrumb } from '@/Components/shared/Breadcrumb'
import { PageShell, PageHead } from '@/Components/shared/DetailKit'
import { TaskForm, todayCalendarKey, type CaseOption, type LegalRequestOption, type TaskFormData } from '@/Components/domain/TaskForm'
import type { User } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  cases:         CaseOption[]
  legalRequests: LegalRequestOption[]
  users:         Pick<User, 'id' | 'name'>[]
  prefill?:      { case_id: string; legal_request_id: string; due_date?: string }
}

export default function TaskCreate({ cases, legalRequests, users, prefill }: Props) {
  const { data, setData, post, processing, errors } = useForm<TaskFormData>({
    title:            '',
    case_id:          prefill?.case_id ?? '',
    legal_request_id: prefill?.legal_request_id ?? '',
    assigned_to:      '',
    priority:         'medium',
    due_date:         prefill?.due_date ?? '',
    reminder_days:    1,
    description:      '',
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/tasks')
  }

  return (
    <AppLayout>
      <Head title="مهمة جديدة" />
      <PageWrapper>
        <PageShell>
          <Breadcrumb
            items={[
              { label: 'الرئيسية', href: '/dashboard' },
              { label: 'المهام', href: '/tasks' },
              { label: 'مهمة جديدة' },
            ]}
          />

          <PageHead
            icon={<CheckSquare className="size-6" />}
            title="إنشاء مهمة جديدة"
            subtitle="تُنشأ المهمة بحالة «جديدة» ويُخطَر مسؤول التنفيذ قبل موعد الاستحقاق"
          />

          <TaskForm
            data={data}
            errors={errors}
            processing={processing}
            cases={cases}
            legalRequests={legalRequests}
            users={users}
            onChange={setData}
            onSubmit={submit}
            submitLabel="إنشاء المهمة"
            submitIcon={<Save className="size-4" />}
            minDueDate={todayCalendarKey()}
          />
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
