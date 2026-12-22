import { Head, Link, useForm } from '@inertiajs/react'
import {
  Bell, Mail, MessageCircle, Smartphone, Save, Database,
  Scale, Gavel, FileCheck, Receipt, UserRound, UserCheck, Users, ListChecks,
} from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageHead } from '@/Components/list/PageHead'
import { FormSection } from '@/Components/form/FormSection'
import { Switch } from '@/Components/form/Switch'
import { btn } from '@/Components/ui/buttonStyles'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { cn } from '@/lib/utils'
import type { NotificationPreference } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  preferences: NotificationPreference
  /** SMS and WhatsApp need a mobile number on «حسابي» (D-29). */
  hasPhone?: boolean
}

export default function NotificationsSettings({ preferences, hasPhone = true }: Props) {
  const { data, setData, put, processing } = useForm({
    email_enabled:    preferences.email_enabled,
    whatsapp_enabled: preferences.whatsapp_enabled,
    sms_enabled:      preferences.sms_enabled,
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    put('/settings/notifications')
  }

  // Without a number the two phone channels deliver nowhere — the server skips
  // them (ResolvesChannels), and the page says so rather than offer a switch
  // that does nothing.
  const phoneNote = hasPhone ? undefined : (
    <>
      يحتاج رقم جوال —{' '}
      <Link href="/account" className="font-bold text-navy-700 underline underline-offset-2 hover:text-gold-700">أضفه من «حسابي»</Link>
    </>
  )

  return (
    <AppLayout title="إعدادات الإشعارات">
      <Head title="إعدادات الإشعارات" />

      <div className="px-4 pb-12 pt-4 sm:px-6 sm:pb-14 sm:pt-[22px]">
        <PageHead icon={<Bell />} title="إعدادات الإشعارات" sub="تحكّم في قنوات استلامك للتنبيهات." />

        <SettingsTabs />

        <div className="grid max-w-3xl gap-5">
          <form onSubmit={handleSubmit}>
            <FormSection n={1} id="ns-channels-h" title="قنوات الإشعارات" description="اختر الوسائل التي تصلك عليها التنبيهات">
              <div className="grid gap-3">
                <ChannelRow icon={<Mail className="size-[18px]" />} label="البريد الإلكتروني" description="استلام الإشعارات عبر البريد الإلكتروني"
                  checked={data.email_enabled} onChange={(v) => setData('email_enabled', v)} />
                <ChannelRow icon={<MessageCircle className="size-[18px]" />} label="واتساب" description="استلام الإشعارات عبر واتساب"
                  checked={data.whatsapp_enabled} onChange={(v) => setData('whatsapp_enabled', v)} unavailable={phoneNote} />
                <ChannelRow icon={<Smartphone className="size-[18px]" />} label="رسائل SMS" description="استلام الإشعارات عبر الرسائل النصية"
                  checked={data.sms_enabled} onChange={(v) => setData('sms_enabled', v)} unavailable={phoneNote} />
              </div>
              <div>
                <button type="submit" disabled={processing} className={btn('primary')}>
                  <Save aria-hidden="true" />
                  حفظ الإعدادات
                </button>
              </div>
            </FormSection>
          </form>

          {/* ── System notifications reference (read-only documentation) ── */}
          <NotificationsReference />
        </div>
      </div>
    </AppLayout>
  )
}

/* ────────────────────────────────────────────────────────────────────────────
 * System notifications reference
 * A read-only catalogue documenting every notification the system sends: when
 * it fires, who receives it, and over which channels. Kept in sync with
 * app/Notifications/* and the dispatching listeners/jobs.
 * ──────────────────────────────────────────────────────────────────────────── */

type Recipient = 'lawyer' | 'client' | 'finance' | 'assignee'

interface NotificationDoc {
  title: string
  trigger: string
  recipients: Recipient[]
  note?: string
}

interface NotificationGroup {
  key: string
  label: string
  icon: React.ReactNode
  iconClass: string
  items: NotificationDoc[]
}

const RECIPIENT_META: Record<Recipient, { label: string; icon: React.ReactNode; className: string }> = {
  lawyer:   { label: 'المحامي المكلّف',      icon: <Scale className="size-3" />,     className: 'bg-info-soft text-info' },
  client:   { label: 'العميل',               icon: <UserRound className="size-3" />, className: 'bg-gold-100 text-gold-700' },
  finance:  { label: 'الفريق المالي',        icon: <Users className="size-3" />,     className: 'bg-success-soft text-success' },
  assignee: { label: 'الموظف المكلّف',       icon: <UserCheck className="size-3" />, className: 'bg-info-soft text-info' },
}

const NOTIFICATION_CATALOG: NotificationGroup[] = [
  {
    key: 'cases',
    label: 'القضايا',
    icon: <Scale className="size-[18px]" />,
    iconClass: 'bg-info-soft text-info',
    items: [
      {
        title: 'تعيينك على قضية',
        trigger: 'عند إسناد قضية إلى محامٍ',
        recipients: ['lawyer'],
      },
      {
        title: 'إغلاق قضية',
        trigger: 'عند إغلاق القضية نهائياً',
        recipients: ['client'],
      },
    ],
  },
  {
    key: 'hearings',
    label: 'الجلسات',
    icon: <Gavel className="size-[18px]" />,
    iconClass: 'bg-gold-100 text-gold-700',
    items: [
      {
        title: 'تذكير بجلسة قادمة',
        trigger: 'قبل موعد الجلسة حسب مدة التذكير المحددة',
        recipients: ['lawyer', 'client'],
        note: 'يصل العميل فقط عند تفعيل بوابته الإلكترونية',
      },
    ],
  },
  {
    key: 'tasks',
    label: 'المهام',
    icon: <ListChecks className="size-[18px]" />,
    iconClass: 'bg-info-soft text-info',
    items: [
      {
        title: 'تذكير بمهمة قرب موعدها',
        trigger: 'قبل تاريخ استحقاق المهمة حسب مدة التذكير المحددة',
        recipients: ['assignee'],
      },
    ],
  },
  {
    key: 'contracts',
    label: 'عقود الأتعاب',
    icon: <FileCheck className="size-[18px]" />,
    iconClass: 'bg-navy-50 text-navy-700',
    items: [
      {
        title: 'عقد بانتظار موافقتك',
        trigger: 'عند إرسال عقد الأتعاب إلى العميل للمراجعة',
        recipients: ['client'],
      },
      {
        title: 'اعتماد العميل للعقد',
        trigger: 'عند موافقة العميل على العقد من البوابة',
        recipients: ['finance'],
      },
      {
        title: 'رفض العميل للعقد',
        trigger: 'عند رفض العميل للعقد مع بيان السبب',
        recipients: ['finance'],
      },
    ],
  },
  {
    key: 'finance',
    label: 'الفواتير والمدفوعات',
    icon: <Receipt className="size-[18px]" />,
    iconClass: 'bg-success-soft text-success',
    items: [
      {
        title: 'إصدار فاتورة ضريبية',
        trigger: 'عند إصدار فاتورة جديدة للعميل',
        recipients: ['client'],
      },
      {
        title: 'فاتورة متأخرة السداد',
        trigger: 'عند تجاوز الفاتورة تاريخ الاستحقاق دون سداد',
        recipients: ['client'],
      },
      {
        title: 'تسجيل سند قبض',
        trigger: 'عند تسجيل دفعة على فاتورة',
        recipients: ['finance'],
      },
      {
        title: 'تأكيد استلام دفعة',
        trigger: 'عند تسجيل دفعة على فاتورة العميل',
        recipients: ['client'],
      },
    ],
  },
]

const CHANNEL_LEGEND = [
  { icon: <Database className="size-3.5" />,      label: 'داخل النظام',  hint: 'دائماً — جرس الإشعارات' },
  { icon: <Mail className="size-3.5" />,          label: 'البريد',        hint: 'حسب تفضيل المستلم' },
  { icon: <MessageCircle className="size-3.5" />, label: 'واتساب',        hint: 'حسب تفضيل المستلم' },
  { icon: <Smartphone className="size-3.5" />,    label: 'SMS',           hint: 'حسب تفضيل المستلم' },
]

function RecipientChip({ recipient }: { recipient: Recipient }) {
  const meta = RECIPIENT_META[recipient]
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold', meta.className)}>
      {meta.icon}
      {meta.label}
    </span>
  )
}

function NotificationsReference() {
  return (
    <FormSection n={2} id="ns-reference-h" title="دليل إشعارات النظام" description="ما الإشعارات التي يرسلها النظام، ومتى، ومَن يستلمها">
      {/* Channel legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface-2 px-4 py-3">
        {CHANNEL_LEGEND.map((c) => (
          <div key={c.label} className="flex items-center gap-2">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg bg-line-2 text-muted">{c.icon}</span>
            <div className="leading-tight">
              <p className="text-[12.5px] font-bold text-ink">{c.label}</p>
              <p className="text-[11px] text-subtle">{c.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5">
        {NOTIFICATION_CATALOG.map((group) => (
          <div key={group.key}>
            <div className="mb-2.5 flex items-center gap-2">
              <span aria-hidden="true" className={cn('grid size-8 place-items-center rounded-lg', group.iconClass)}>{group.icon}</span>
              <h3 className="text-[14px] font-bold text-navy-800">{group.label}</h3>
            </div>

            <div className="overflow-hidden rounded-xl border border-line">
              {group.items.map((item, i) => (
                <div
                  key={item.title}
                  className={cn(
                    'flex flex-col gap-2.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between',
                    i > 0 && 'border-t border-line-2',
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[12px] text-subtle">{item.trigger}</p>
                    {item.note && (
                      <p className="mt-1 text-[11.5px] font-medium text-gold-700">* {item.note}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {item.recipients.map((r) => (
                      <RecipientChip key={r} recipient={r} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="text-[12px] leading-relaxed text-subtle">
        إشعار «داخل النظام» يصل دائماً عبر جرس الإشعارات. أما البريد وواتساب والرسائل النصية فتُرسل
        وفق القنوات التي يفعّلها كل مستلم — يضبطها الموظفون من هذه الصفحة، ويضبطها العملاء من بوابتهم الإلكترونية.
      </p>
    </FormSection>
  )
}

/**
 * One delivery channel and its switch. `unavailable` disables the switch and
 * says why — kept visible rather than hidden, so the owner learns the channel
 * exists and what it takes to use it.
 */
function ChannelRow({ icon, label, description, checked, onChange, unavailable }: {
  icon: React.ReactNode
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  unavailable?: React.ReactNode
}) {
  const on = checked && !unavailable

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-surface-2 px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className={cn('grid size-9 shrink-0 place-items-center rounded-lg transition-colors', on ? 'bg-navy-800 text-white' : 'bg-line-2 text-faint')}>
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{label}</p>
          {description && <p className="mt-0.5 text-xs text-subtle">{description}</p>}
          {unavailable && <p className="mt-1 text-xs font-semibold text-warning">{unavailable}</p>}
        </div>
      </div>
      <Switch checked={on} onChange={onChange} label={label} disabled={Boolean(unavailable)} />
    </div>
  )
}
