import React from 'react'
import { Link, useForm, usePage } from '@inertiajs/react'
import { motion } from 'framer-motion'
import { Scale, Loader2 } from 'lucide-react'
import { cardVariants } from '@/lib/animations'
import type { PageProps } from '@/types/inertia'

interface LoginForm {
    email: string
    password: string
    remember: boolean
}

export default function Login() {
    const { flash } = usePage<PageProps>().props
    const { data, setData, post, processing, errors } = useForm<LoginForm>({
        email: '',
        password: '',
        remember: false,
    })

    function submit(e: React.FormEvent) {
        e.preventDefault()
        post('/login')
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-[#111d3c] to-[#1e3060] flex items-center justify-center p-4" dir="rtl">
            <motion.div
                variants={cardVariants}
                initial="initial"
                animate="animate"
                className="w-full max-w-md"
            >
                {/* Card */}
                <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
                    {/* Header */}
                    <div className="bg-[#111d3c] px-8 py-8 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#c9a227]/20 mb-4">
                            <Scale className="w-8 h-8 text-[#c9a227]" />
                        </div>
                        <h1 className="text-2xl font-bold text-white">نظام إدارة القضايا</h1>
                        <p className="text-white/50 text-sm mt-1">تسجيل دخول فريق العمل</p>
                    </div>

                    {/* Form */}
                    <form onSubmit={submit} className="px-8 py-8 space-y-5">
                        {/* After a reset: «تم تعيين كلمة المرور الجديدة…» — no layout, so no toast. */}
                        {flash?.success && (
                            <p role="status" className="rounded-lg border border-success/30 bg-success-soft px-3 py-2.5 text-sm text-success">
                                {flash.success}
                            </p>
                        )}

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                البريد الإلكتروني
                            </label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#111d3c]/30 focus:border-[#111d3c] transition text-sm"
                                placeholder="admin@example.sa"
                                autoComplete="email"
                                required
                            />
                            {errors.email && (
                                <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                            )}
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                كلمة المرور
                            </label>
                            <input
                                type="password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#111d3c]/30 focus:border-[#111d3c] transition text-sm"
                                placeholder="••••••••"
                                autoComplete="current-password"
                                required
                            />
                            {errors.password && (
                                <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                            )}
                        </div>

                        {/* Remember me · forgot password */}
                        <div className="flex items-center justify-between gap-3">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#111d3c] accent-[#111d3c]"
                                />
                                <span className="text-sm text-slate-600">تذكرني</span>
                            </label>
                            <Link href="/forgot-password" className="text-sm font-medium text-[#111d3c] hover:underline">
                                نسيت كلمة المرور؟
                            </Link>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full flex items-center justify-center gap-2 bg-[#111d3c] hover:bg-[#1e3060] text-white font-medium py-2.5 px-4 rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {processing && <Loader2 className="w-4 h-4 animate-spin" />}
                            دخول
                        </button>
                    </form>
                </div>

                <p className="text-center text-white/30 text-xs mt-6">
                    هل أنت عميل؟{' '}
                    <a href="/portal/login" className="text-[#c9a227] hover:underline">
                        بوابة العملاء
                    </a>
                </p>
            </motion.div>
        </div>
    )
}
