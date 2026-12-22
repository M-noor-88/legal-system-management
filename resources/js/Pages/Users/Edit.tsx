import { Head } from '@inertiajs/react'
import { Pencil } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { UserForm, type UserFormAbilities } from '@/Components/users/UserForm'
import type { PageProps } from '@/types/inertia'
import type { RoleOption } from '@/types/users'

interface Props extends PageProps {
  user: { id: string; name: string; email: string; role: string; is_active: boolean }
  roles: RoleOption[]
  /** The viewer's own account: name and e-mail only. */
  self: boolean
  can: UserFormAbilities
}

export default function UserEdit({ user, roles, self, can }: Props) {
  return (
    <AppLayout title={`تعديل ${user.name}`}>
      <Head title={`تعديل ${user.name}`} />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<Pencil />} title={`تعديل المستخدم: ${user.name}`} sub="بيانات الحساب ودوره وحالته." />

        <UserForm
          mode="edit"
          initial={{
            name: user.name,
            email: user.email,
            role: user.role,
            is_active: user.is_active,
            password: '',
            password_confirmation: '',
            acknowledge_custody: false,
          }}
          roles={roles}
          can={can}
          self={self}
          action={`/users/${user.id}`}
          cancelHref={`/users/${user.id}`}
          userId={user.id}
        />
      </div>
    </AppLayout>
  )
}
