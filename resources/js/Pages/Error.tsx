import { Head, Link, usePage } from '@inertiajs/react'
import { ArrowRight, Clock, Compass, Home, RotateCw, ServerCrash, ShieldAlert, Wrench } from 'lucide-react'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import AppLayout from '@/Layouts/AppLayout'
import type { PageProps } from '@/types/inertia'

interface Props {
  /** HTTP status forwarded by the server (bootstrap/app.php). */
  status?: number
}

const DOTS = {
  backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(22,35,63,0.04) 1px, transparent 0)',
  backgroundSize: '22px 22px',
}

const BTN_BASE = 'inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#c9a227]/45'
const BTN = {
  primary: `${BTN_BASE} bg-[#1e2f54] text-white hover:-translate-y-px hover:bg-[#27406f] hover:shadow-[0_6px_18px_rgba(22,35,63,0.22)]`,
  ghost: `${BTN_BASE} border border-[#e3e8f0] bg-white text-[#5b6677] hover:bg-slate-50 hover:text-[#1e2f54]`,
}

interface ErrorMeta { icon: ReactNode; title: string; desc: string }

/** Copy + iconography per status — friendly, Arabic, and specific. */
const ERRORS: Record<number, ErrorMeta> = {
  403: {
    icon: <ShieldAlert className="size-9" />,
    title: 'لا تملك صلاحية الوصول',
    desc: 'هذه الصفحة محجوبة عن دورك الحالي. إذا كنت تحتاجها لعملك، تواصل مع مدير النظام لمنحك الصلاحية المناسبة.',
  },
  404: {
    icon: <Compass className="size-9" />,
    title: 'الصفحة غير موجودة',
    desc: 'الرابط الذي طلبته غير موجود، أو ربما تم نقله أو حذفه.',
  },
  419: {
    icon: <Clock className="size-9" />,
    title: 'انتهت صلاحية الجلسة',
    desc: 'انتهت مدة جلستك لأسباب أمنية. حدّث الصفحة ثم أعد المحاولة.',
  },
  500: {
    icon: <ServerCrash className="size-9" />,
    title: 'حدث خطأ غير متوقع',
    desc: 'واجه الخادم مشكلة أثناء معالجة طلبك. تم تسجيل الخطأ وسنعمل على معالجته.',
  },
  503: {
    icon: <Wrench className="size-9" />,
    title: 'النظام تحت الصيانة',
    desc: 'نُجري بعض التحسينات حالياً. يرجى المحاولة بعد قليل.',
  },
}

/** The centered alert panel — reads as an elegant dialog, matching the app's navy/gold system. */
function ErrorPanel({ status, home, homeLabel }: { status: number; home: string; homeLabel: string }) {
  const meta = ERRORS[status] ?? ERRORS[500]

  return (
    <div className="relative grid min-h-[72vh] place-items-center px-5 py-12" style={DOTS}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 size-[440px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.10),transparent_70%)]" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        role="alert"
        className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#e3e8f0] bg-white p-8 text-center shadow-[0_24px_60px_rgba(22,35,63,0.18)]"
      >
        {/* Oversized status watermark */}
        <div dir="ltr" className="pointer-events-none absolute -right-3 -top-7 select-none text-[128px] font-black leading-none text-[#16233f]/[0.035]">
          {status}
        </div>

        <div className="relative mx-auto mb-5 grid size-[72px] place-items-center rounded-2xl bg-gradient-to-br from-[#1e2f54] to-[#27406f] text-[#dbb84e] shadow-[0_12px_28px_rgba(22,35,63,0.28)] ring-1 ring-inset ring-white/10">
          {meta.icon}
        </div>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#f6edd2] px-3 py-1 text-[11px] font-bold text-[#b8902a]">
          <span>رمز الخطأ</span>
          <span dir="ltr" className="font-mono">{status}</span>
        </div>

        <h1 className="mt-3.5 text-[22px] font-extrabold text-[#16233f]">{meta.title}</h1>
        <p className="mx-auto mt-2.5 max-w-sm text-[14px] leading-[1.9] text-[#5b6677]">{meta.desc}</p>

        <div className="mt-7 flex flex-col-reverse items-center justify-center gap-2.5 sm:flex-row">
          <button type="button" onClick={() => window.history.back()} className={BTN.ghost}>
            <ArrowRight className="size-4" />
            رجوع
          </button>
          {status === 419 ? (
            <button type="button" onClick={() => window.location.reload()} className={BTN.primary}>
              <RotateCw className="size-4" />
              تحديث الصفحة
            </button>
          ) : (
            <Link href={home} className={BTN.primary}>
              <Home className="size-4" />
              {homeLabel}
            </Link>
          )}
        </div>
      </motion.div>
    </div>
  )
}

export default function ErrorPage({ status = 500 }: Props) {
  const { auth } = usePage<PageProps>().props
  const isStaff = !!auth?.user
  const isClient = !!auth?.client

  const home = isStaff ? '/dashboard' : isClient ? '/portal' : '/login'
  const homeLabel = isStaff ? 'العودة إلى لوحة التحكم' : isClient ? 'العودة إلى البوابة' : 'تسجيل الدخول'

  const meta = ERRORS[status] ?? ERRORS[500]
  const title = `${status} — ${meta.title}`
  const panel = <ErrorPanel status={status} home={home} homeLabel={homeLabel} />

  // Staff keep the app chrome (sidebar/header) so they can navigate away at once;
  // portal clients and guests get a clean standalone screen.
  if (isStaff) {
    return (
      <AppLayout>
        <Head title={title} />
        {panel}
      </AppLayout>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50" dir="rtl">
      <Head title={title} />
      {panel}
    </div>
  )
}
