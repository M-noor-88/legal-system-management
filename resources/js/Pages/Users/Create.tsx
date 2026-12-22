import { Head } from '@inertiajs/react'
import { UserPlus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { UserForm, type UserFormData } from '@/Components/users/UserForm'
import type { PageProps } from '@/types/inertia'
import type { RoleOption } from '@/types/users'

interface Props extends PageProps {
  /** Only the roles this actor may grant (RoleGrants). */
  roles: RoleOption[]
}

const EMPTY: UserFormData = {
  name: '',
  email: '',
  role: '',
  is_active: true,
  password: '',
  password_confirmation: '',
  acknowledge_custody: false,
}

export default function UserCreate({ roles }: Props) {
  return (
    <AppLayout title="مستخدم جديد">
      <Head title="مستخدم جديد" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<UserPlus />} title="مستخدم جديد" sub="حساب لموظف في المكتب، بالدور الذي يحدّد صلاحياته." />

        <UserForm
          mode="create"
          initial={EMPTY}
          roles={roles}
          can={{ assignRole: true, setPassword: true, toggleActive: true }}
          action="/users"
          cancelHref="/users"
        />
      </div>
    </AppLayout>
  )
}
