import React from 'react'
import { Head, Link, useForm, usePage } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Scale, Loader2, Mail, Lock } from 'lucide-react'
import { cardVariants } from '@/lib/animations'
import type { PageProps } from '@/types/inertia'

interface LoginForm {
  email: string
  password: string
  remember: boolean
}

export default function PortalLogin() {
  const { flash } = usePage<PageProps>().props
  const { data, setData, post, processing, errors } = useForm<LoginForm>({
    email: '',
    password: '',
    remember: false,
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    post('/portal/login')
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#16233f] via-[#1e2f54] to-[#27406f] p-4" dir="rtl">
      <Head title="بوابة العميل — تسجيل الدخول" />

      {/* ambient glows */}
      <div className="pointer-events-none absolute -right-32 -top-40 size-96 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.18),transparent_70%)]" />
      <div className="pointer-events-none absolute -bottom-40 -left-32 size-96 rounded-full bg-[radial-gradient(circle,rgba(52,82,138,0.5),transparent_70%)]" />

      <motion.div variants={cardVariants} initial="initial" animate="animate" className="relative w-full max-w-md">
        <div className="overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_rgba(8,15,30,0.45)]">
          {/* Header */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#16233f] to-[#27406f] px-8 py-9 text-center">
            <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.25),transparent_70%)]" />
            <div className="relative mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-[#dbb84e] to-[#b8902a] text-[#16233f] shadow-[0_10px_24px_rgba(201,162,39,0.45)] ring-1 ring-inset ring-white/25">
              <Scale className="size-8" />
            </div>
            <h1 className="relative text-2xl font-extrabold text-white">بوابة العملاء</h1>
            <p className="relative mt-1 text-sm text-white/55">تابع قضاياك وعقودك وفواتيرك بكل سهولة</p>
          </div>

          {/* Form */}
          <form onSubmit={submit} className="space-y-5 px-8 py-8">
            {/* After a reset: «تم تعيين كلمة المرور الجديدة…» — no layout, so no toast. */}
            {flash?.success && (
              <p role="status" className="rounded-lg border border-success/30 bg-success-soft px-3 py-2.5 text-sm text-success">
                {flash.success}
              </p>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#1e2f54]">البريد الإلكتروني</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={data.email}
                  onChange={(e) => setData('email', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pe-4 ps-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#27406f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27406f]/20"
                  placeholder="client@example.sa"
                  autoComplete="email"
                  required
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-[#d24a4a]">{errors.email}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-[#1e2f54]">كلمة المرور</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  value={data.password}
                  onChange={(e) => setData('password', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pe-4 ps-9 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#27406f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27406f]/20"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
              </div>
              {errors.password && <p className="mt-1 text-xs text-[#d24a4a]">{errors.password}</p>}
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="flex cursor-pointer select-none items-center gap-2">
                <input
                  type="checkbox"
                  checked={data.remember}
                  onChange={(e) => setData('remember', e.target.checked)}
                  className="size-4 rounded border-slate-300 accent-[#27406f]"
                />
                <span className="text-sm text-slate-600">تذكرني</span>
              </label>
              <Link href="/portal/forgot-password" className="text-sm font-semibold text-[#27406f] hover:underline">
                نسيت كلمة المرور؟
              </Link>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-br from-[#c9a227] to-[#b8902a] py-2.5 px-4 font-bold text-[#16233f] shadow-[0_6px_18px_rgba(201,162,39,0.35)] transition-all hover:-translate-y-px hover:shadow-[0_8px_22px_rgba(201,162,39,0.45)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {processing && <Loader2 className="size-4 animate-spin" />}
              تسجيل الدخول
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-white/40">
          من فريق العمل؟{' '}
          <a href="/login" className="font-semibold text-[#dbb84e] hover:underline">لوحة التحكم</a>
        </p>
      </motion.div>
    </div>
  )
}
