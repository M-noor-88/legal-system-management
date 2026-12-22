import { Head } from '@inertiajs/react'
import { ShieldPlus } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { RoleForm, type RoleTemplate } from '@/Components/roles/RoleForm'
import type { CatalogGroup } from '@/Components/domain/PermissionMatrix'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  catalog: CatalogGroup[]
  /** Existing non-super roles, to start the matrix from. */
  templates?: RoleTemplate[]
}

export default function RoleCreate({ catalog, templates = [] }: Props) {
  return (
    <AppLayout title="دور جديد">
      <Head title="دور جديد" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<ShieldPlus />} title="دور جديد" sub="اسم الدور، وما يستطيع حامله فعله." />
        <SettingsTabs />

        <RoleForm
          mode="create"
          initial={{ key: '', label: '', description: '', permissions: {} }}
          catalog={catalog}
          templates={templates}
          action="/roles"
        />
      </div>
    </AppLayout>
  )
}
