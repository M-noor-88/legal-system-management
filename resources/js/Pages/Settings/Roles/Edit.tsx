import { Head } from '@inertiajs/react'
import { Shield } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { RoleForm } from '@/Components/roles/RoleForm'
import type { CatalogGroup, Grants } from '@/Components/domain/PermissionMatrix'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  role: {
    id: number
    key: string
    label: string
    description: string | null
    is_system: boolean
    is_super: boolean
    grants: Grants
    /** Every account on the role — the save reaches all of them. */
    users_count?: number
  }
  catalog: CatalogGroup[]
}

export default function RoleEdit({ role, catalog }: Props) {
  return (
    <AppLayout title={`تعديل ${role.label}`}>
      <Head title={`تعديل الدور — ${role.label}`} />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<Shield />} title={`تعديل الدور: ${role.label}`} sub="الاسم والوصف والصلاحيات." />
        <SettingsTabs />

        <RoleForm
          mode="edit"
          initial={{ key: role.key, label: role.label, description: role.description ?? '', permissions: role.grants }}
          catalog={catalog}
          action={`/roles/${role.id}`}
          isSuper={role.is_super}
          roleKey={role.key}
          usersCount={role.users_count}
        />
      </div>
    </AppLayout>
  )
}
