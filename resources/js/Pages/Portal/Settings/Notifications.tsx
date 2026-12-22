import { Head, useForm } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Bell, Mail, MessageCircle, Smartphone, Save, Info } from 'lucide-react'
import PortalLayout from '@/Layouts/PortalLayout'
import {
  CARD, BTN, STACK, RISE, CardHead, InfoNote, PortalPageHead, T,
} from '@/Components/portal/PortalKit'
import { cn } from '@/lib/utils'

interface Props {
  preferences: {
    email_enabled: boolean
    whatsapp_enabled: boolean
    sms_enabled: boolean
  }
  contact: {
    email: string
    phone: string
  }
}

export default function PortalNotificationSettings({ preferences, contact }: Props) {
  const { data, setData, put, processing } = useForm({
    email_enabled:    preferences.email_enabled,
    whatsapp_enabled: preferences.whatsapp_enabled,
    sms_enabled:      preferences.sms_enabled,
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    put('/portal/settings/notifications')
  }

  return (
    <PortalLayout title="إعدادات الإشعارات">
      <Head title="إعدادات الإشعارات" />

      <form onSubmit={submit}>
        <motion.div variants={STACK} initial="initial" animate="animate" className="mx-auto max-w-2xl space-y-5">
          <motion.div variants={RISE}>
            <PortalPageHead
              icon={<Bell className="size-6" />}
              title="إعدادات الإشعارات"
              subtitle="اختر الوسائل التي تصلك عليها تنبيهات قضاياك وفواتيرك وعقودك"
            />
          </motion.div>

          <motion.div variants={RISE} className={CARD}>
            <CardHead icon={<Bell className="size-[18px]" />} title="قنوات الإشعارات" />
            <div className="space-y-3 p-5">
              <Toggle
                icon={<Mail className="size-[18px]" />}
                label="البريد الإلكتروني"
                description={contact.email ? `تصلك على ${contact.email}` : 'استلام الإشعارات عبر البريد الإلكتروني'}
                checked={data.email_enabled}
                onChange={(v) => setData('email_enabled', v)}
              />
              <Toggle
                icon={<MessageCircle className="size-[18px]" />}
                label="واتساب"
                description={contact.phone ? `تصلك على ${contact.phone}` : 'استلام الإشعارات عبر واتساب'}
                checked={data.whatsapp_enabled}
                onChange={(v) => setData('whatsapp_enabled', v)}
              />
              <Toggle
                icon={<Smartphone className="size-[18px]" />}
                label="رسائل SMS"
                description={contact.phone ? `تصلك على ${contact.phone}` : 'استلام الإشعارات عبر الرسائل النصية'}
                checked={data.sms_enabled}
                onChange={(v) => setData('sms_enabled', v)}
              />
            </div>
          </motion.div>

          <motion.div variants={RISE}>
            <InfoNote tone={T.info} icon={<Info className="size-4" />}>
              تصلك الإشعارات دائماً داخل البوابة عبر جرس التنبيهات، بغضّ النظر عن هذه الإعدادات.
              الخيارات أعلاه تتحكّم فقط في الإشعارات الخارجية (البريد وواتساب والرسائل النصية).
            </InfoNote>
          </motion.div>

          <motion.div variants={RISE}>
            <button type="submit" disabled={processing} className={BTN.primary}>
              <Save className="size-4" />
              حفظ الإعدادات
            </button>
          </motion.div>
        </motion.div>
      </form>
    </PortalLayout>
  )
}

interface ToggleProps {
  icon: React.ReactNode
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
}

function Toggle({ icon, label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[#e3e8f0] bg-[#fafbfd] px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg transition-colors', checked ? 'bg-[#1e2f54] text-white' : 'bg-[#eef1f6] text-[#8a94a6]')}>
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#1c2434]">{label}</p>
          {description && <p className="mt-0.5 text-xs text-[#8a94a6]" dir="auto">{description}</p>}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        dir="ltr"
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1e2f54]/40 focus-visible:ring-offset-2',
          checked ? 'bg-[#1e2f54]' : 'bg-slate-300',
        )}
      >
        <span
          aria-hidden="true"
          className={cn('block h-5 w-5 rounded-full bg-white shadow-md transition-transform', checked ? 'translate-x-5' : 'translate-x-0')}
        />
      </button>
    </div>
  )
}
