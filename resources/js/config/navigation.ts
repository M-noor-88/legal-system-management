import type { LucideIcon } from 'lucide-react'
import {
  LayoutDashboard, Users, Scale, Gavel, ClipboardList, FileText,
  Building2, Briefcase, FileCheck, CalendarClock, BarChart3,
  FilePenLine, Receipt, Wallet, PieChart,
  UserCircle, ShieldCheck, Database, Settings, Bell, History,
  UserPlus, CalendarPlus, ListChecks, Banknote,
} from 'lucide-react'

/**
 * The staff navigation — ONE definition read by the sidebar, the header's
 * location crumbs and the Ctrl+K palette, so the three can never disagree.
 *
 * `permission` mirrors the gate on the route itself (null = every staff user);
 * the server stays authoritative. Advisory items need no feature flag here:
 * `usePermissions().can()` already answers false for a module the office did
 * not buy.
 */

export interface NavItem {
  key: string
  label: string
  href: string
  icon: LucideIcon
  permission: string | null
  /** Extra words the search palette should match (synonyms an operator types). */
  keywords?: string
}

export interface NavGroup {
  key: string
  label: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'home',
    label: 'الرئيسية',
    items: [
      { key: 'dashboard', label: 'لوحة التحكم', href: '/dashboard', icon: LayoutDashboard, permission: null, keywords: 'الرئيسية' },
    ],
  },
  {
    // «إدارة القضايا» rather than «الإدارة القانونية» (D-16): the advisory group
    // below is «الإدارة القانونية للشركات», and two near-identical labels are a
    // daily source of confusion.
    key: 'litigation',
    label: 'إدارة القضايا',
    items: [
      { key: 'clients',   label: 'العملاء',   href: '/clients',   icon: Users,         permission: 'clients.viewAny',  keywords: 'موكلين عميل أفراد شركات' },
      { key: 'cases',     label: 'القضايا',   href: '/cases',     icon: Scale,         permission: 'cases.viewAny',    keywords: 'دعاوى دعوى قضية' },
      { key: 'hearings',  label: 'الجلسات',   href: '/hearings',  icon: Gavel,         permission: 'hearings.viewAny', keywords: 'جلسة محكمة مواعيد تقويم' },
      { key: 'tasks',     label: 'المهام',    href: '/tasks',     icon: ClipboardList, permission: 'tasks.viewAny',    keywords: 'مهمة أعمال' },
      { key: 'documents', label: 'المستندات', href: '/documents', icon: FileText,      permission: 'documents.view',   keywords: 'ملفات وثائق مرفقات' },
    ],
  },
  {
    key: 'advisory',
    label: 'الإدارة القانونية للشركات',
    items: [
      { key: 'companies',   label: 'الشركات',           href: '/advisory/companies',   icon: Building2,     permission: 'advisory.companies.viewAny',   keywords: 'ملف شركة' },
      { key: 'requests',    label: 'الطلبات',           href: '/advisory/requests',    icon: Briefcase,     permission: 'advisory.requests.viewAny',    keywords: 'طلبات قانونية استشارات' },
      // «عقود الشركات» — the CLIENT's contracts, as distinct from «عقود الأتعاب»
      // in the finance group, which are the firm's own (D-16).
      { key: 'contracts',   label: 'عقود الشركات',      href: '/advisory/contracts',   icon: FileCheck,     permission: 'advisory.contracts.viewAny',   keywords: 'عقد تجديد' },
      { key: 'obligations', label: 'الالتزامات',        href: '/advisory/obligations', icon: CalendarClock, permission: 'advisory.obligations.viewAny', keywords: 'مواعيد نظامية تراخيص' },
      // Under /advisory rather than /reports: /reports is gated on
      // `reports.financial`, so a role holding only `advisory.reports` could
      // never reach a page beneath it.
      { key: 'advisoryReports', label: 'تقارير الاستشارات', href: '/advisory/reports', icon: BarChart3, permission: 'advisory.reports' },
    ],
  },
  {
    key: 'finance',
    label: 'المالية والتقارير',
    items: [
      { key: 'feeContracts', label: 'عقود الأتعاب', href: '/finance/contracts', icon: FilePenLine, permission: 'finance.contracts.viewAny' },
      { key: 'invoices',     label: 'الفواتير',     href: '/finance/invoices',  icon: Receipt,     permission: 'finance.invoices.viewAny', keywords: 'فاتورة ضريبية زاتكا' },
      // The receipts list authorizes `viewAny` on Invoice — the link follows it.
      { key: 'receipts',     label: 'سندات القبض',  href: '/finance/receipts',  icon: Wallet,      permission: 'finance.invoices.viewAny', keywords: 'سند دفعات مقبوضات' },
      { key: 'reports',      label: 'التقارير',     href: '/reports',           icon: PieChart,    permission: 'reports.financial', keywords: 'تقرير مالي' },
    ],
  },
  {
    key: 'system',
    label: 'النظام',
    items: [
      // `users.viewAny` — the same gate as the route. Safe since R1: a profile
      // sends devices and IPs only to `users.manageSessions` (SEC-06).
      { key: 'users',         label: 'المستخدمون',          href: '/users',                  icon: UserCircle,  permission: 'users.viewAny', keywords: 'موظفين حسابات' },
      { key: 'roles',         label: 'الأدوار والصلاحيات', href: '/roles',                  icon: ShieldCheck, permission: 'roles.manage', keywords: 'صلاحيات دور' },
      { key: 'lookups',       label: 'البيانات الرئيسية',   href: '/master-data',            icon: Database,    permission: 'lookups.manage', keywords: 'قوائم أنواع محاكم' },
      { key: 'settings',      label: 'الإعدادات',           href: '/settings',               icon: Settings,    permission: 'settings.office', keywords: 'إعدادات المكتب الرقم الضريبي' },
      { key: 'notifications', label: 'تفضيلات الإشعارات',   href: '/settings/notifications', icon: Bell,        permission: null, keywords: 'إشعارات قنوات بريد' },
      { key: 'audit',         label: 'سجل النشاط',          href: '/settings/audit',         icon: History,     permission: 'settings.audit', keywords: 'تدقيق' },
    ],
  },
]

/** Create shortcuts — header «إنشاء» menu and the palette's actions. */
export interface CreateAction {
  key: string
  label: string
  href: string
  icon: LucideIcon
  /** Every listed permission is required (create screens that also need a list). */
  permissions: string[]
  group: 'core' | 'finance' | 'advisory'
}

export const CREATE_ACTIONS: CreateAction[] = [
  { key: 'case',    label: 'قضية جديدة',      href: '/cases/create',     icon: Scale,         permissions: ['cases.create'],    group: 'core' },
  { key: 'client',  label: 'عميل جديد',       href: '/clients/create',   icon: UserPlus,      permissions: ['clients.create'],  group: 'core' },
  { key: 'hearing', label: 'جدولة جلسة',      href: '/hearings/create',  icon: CalendarPlus,  permissions: ['hearings.create'], group: 'core' },
  { key: 'task',    label: 'مهمة جديدة',      href: '/tasks/create',     icon: ListChecks,    permissions: ['tasks.create'],    group: 'core' },
  { key: 'invoice', label: 'إصدار فاتورة',    href: '/finance/invoices/create', icon: Receipt, permissions: ['finance.invoices.create'], group: 'finance' },
  // The receipt form authorizes `create` on Invoice and saving it needs
  // `registerReceipt` — both, or the form opens and cannot be submitted.
  { key: 'receipt', label: 'تسجيل سند قبض',   href: '/finance/receipts/create', icon: Banknote, permissions: ['finance.invoices.create', 'finance.invoices.registerReceipt'], group: 'finance' },
  { key: 'request', label: 'طلب قانوني جديد', href: '/advisory/requests/create', icon: Briefcase, permissions: ['advisory.requests.create'], group: 'advisory' },
]

/**
 * The nav href the current path belongs to — the longest matching prefix, so
 * `/settings/notifications` resolves to itself and not to `/settings`.
 */
export function activeNavHref(path: string, hrefs: string[]): string | undefined {
  const clean = path.split('?')[0].split('#')[0]

  return hrefs
    .filter((href) => clean === href || clean.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0]
}

/** The group and item for a path, for the header's location crumbs. */
export function locate(path: string): { group: NavGroup; item: NavItem } | null {
  const href = activeNavHref(path, NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)))
  if (!href) return null

  for (const group of NAV_GROUPS) {
    const item = group.items.find((i) => i.href === href)
    if (item) return { group, item }
  }

  return null
}
