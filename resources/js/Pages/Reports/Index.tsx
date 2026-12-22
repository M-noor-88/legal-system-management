import { Head, Link } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { BarChart3, Wallet, Scale, Gavel, ClipboardList, Users, Briefcase, ChevronLeft } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { CARD, STACK, RISE, PageShell, PageHead } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  can: { financial: boolean; cases: boolean; hearings: boolean; tasks: boolean; lawyers: boolean; advisory: boolean }
}

const REPORTS = [
  { key: 'financial', href: '/reports/financial', icon: Wallet,        tone: 'bg-[#e4f6ee] text-[#1f9d6b]', title: 'التقرير المالي',  desc: 'الفواتير والتحصيل والمبالغ المستحقة وطرق السداد' },
  { key: 'cases',     href: '/reports/cases',     icon: Scale,         tone: 'bg-[#e6f0fb] text-[#2f76c4]', title: 'تقرير القضايا',  desc: 'التوزيع حسب الحالة والنوع ونسبة النجاح ومتوسط المدة' },
  { key: 'hearings',  href: '/reports/hearings',  icon: Gavel,         tone: 'bg-[#f6edd2] text-[#b8902a]', title: 'تقرير الجلسات',  desc: 'الجلسات حسب الحالة وتوزيعها على المحامين' },
  { key: 'tasks',     href: '/reports/tasks',     icon: ClipboardList, tone: 'bg-[#efeafe] text-[#7c5cd6]', title: 'تقرير المهام',   desc: 'المهام حسب الأولوية والحالة والموظف المسؤول' },
  { key: 'lawyers',   href: '/reports/lawyers',   icon: Users,         tone: 'bg-[#eaf2ff] text-[#27406f]', title: 'أداء المحامين',  desc: 'مؤشرات أداء كل محامٍ: القضايا والجلسات والإيراد' },
  // Lives under /advisory, not /reports: this index is itself gated on
  // `reports.financial`, so the advisory group in the sidebar is the primary
  // door and this card is the second one for whoever holds both keys.
  { key: 'advisory',  href: '/advisory/reports',  icon: Briefcase,     tone: 'bg-[#f1ebfb] text-[#7c5cd6]', title: 'تقارير الاستشارات', desc: 'الطلبات القانونية والعقود والالتزامات وأداء الفريق' },
] as const

export default function ReportsIndex({ can }: Props) {
  const available = REPORTS.filter((r) => can[r.key])

  return (
    <AppLayout>
      <Head title="التقارير" />
      <PageShell>
        <PageHead
          icon={<BarChart3 className="size-6" />}
          title="التقارير"
          subtitle="مؤشرات وإحصاءات المكتب — مع فلترة بالفترة الزمنية وتصدير CSV"
        />

        <motion.div variants={STACK} initial="initial" animate="animate" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {available.map((r) => {
            const Icon = r.icon
            return (
              <motion.div key={r.key} variants={RISE}>
                <Link href={r.href} className={cn(CARD, 'group flex h-full flex-col p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(22,35,63,0.12)]')}>
                  <div className="mb-4 flex items-center justify-between">
                    <span className={cn('grid size-12 place-items-center rounded-xl', r.tone)}>
                      <Icon className="size-6" />
                    </span>
                    <ChevronLeft className="size-5 text-[#cfd6e2] transition-all group-hover:-translate-x-0.5 group-hover:text-[#b8902a]" />
                  </div>
                  <h3 className="text-[16px] font-bold text-[#1e2f54]">{r.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#8a94a6]">{r.desc}</p>
                </Link>
              </motion.div>
            )
          })}
        </motion.div>
      </PageShell>
    </AppLayout>
  )
}
