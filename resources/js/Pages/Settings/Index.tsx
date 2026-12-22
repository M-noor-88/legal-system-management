import { Head, useForm } from '@inertiajs/react'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { Settings, Building2, Landmark, MapPin, ImageIcon, Upload, Save } from 'lucide-react'
import AppLayout from '@/Layouts/AppLayout'
import { PageWrapper } from '@/Components/shared/PageWrapper'
import { SettingsTabs } from '@/Components/shared/SettingsTabs'
import { FormField, Input, Textarea } from '@/Components/ui/FormField'
import { STACK, RISE, PageShell, PageHead, FormSection, FormActions } from '@/Components/shared/DetailKit'
import { cn } from '@/lib/utils'
import type { OfficeSetting } from '@/types/models'
import type { PageProps } from '@/types/inertia'

interface Props extends PageProps {
  settings: OfficeSetting & { logo_url: string | null }
  canEdit:  boolean
}

interface SettingsData {
  office_name: string
  tax_number:  string
  address:     string
  phone:       string
  email:       string
  bank_name:   string
  bank_iban:   string
  logo:        File | null
}

export default function SettingsIndex({ settings, canEdit }: Props) {
  const form = useForm<SettingsData>({
    office_name: settings.office_name ?? '',
    tax_number:  settings.tax_number  ?? '',
    address:     settings.address     ?? '',
    phone:       settings.phone       ?? '',
    email:       settings.email       ?? '',
    bank_name:   settings.bank_name   ?? '',
    bank_iban:   settings.bank_iban   ?? '',
    logo:        null,
  })
  const { data, setData, processing, errors } = form

  const [logoPreview, setLogoPreview] = useState<string | null>(settings.logo_url ?? null)

  function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setData('logo', file)
    setLogoPreview(file ? URL.createObjectURL(file) : (settings.logo_url ?? null))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    form.transform((d) => {
      const out: Record<string, unknown> = { ...d, _method: 'put' }
      if (!out.logo) delete out.logo
      return out
    })
    form.post('/settings', { forceFormData: true, preserveScroll: true })
  }

  return (
    <AppLayout>
      <Head title="إعدادات المكتب" />
      <PageWrapper>
        <PageShell>
          <PageHead
            icon={<Settings className="size-6" />}
            title="الإعدادات"
            subtitle="بيانات المكتب والمعلومات المالية المستخدمة في الفواتير والعقود"
          />

          <SettingsTabs />

          <form onSubmit={submit}>
            <motion.div variants={STACK} initial="initial" animate="animate" className="space-y-5">

              {/* Office identity + logo */}
              <motion.div variants={RISE}>
                <FormSection icon={<Building2 className="size-[18px]" />} title="هوية المكتب" description="الاسم والشعار والرقم الضريبي">
                  <div className="flex flex-col gap-5 sm:flex-row">
                    {/* Logo */}
                    <div className="shrink-0">
                      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">شعار المكتب</span>
                      <div className="flex items-center gap-3">
                        <div className="grid size-20 place-items-center overflow-hidden rounded-2xl border border-[#e3e8f0] bg-[#fafbfd]">
                          {logoPreview ? (
                            <img
                              src={logoPreview}
                              alt="شعار المكتب"
                              className="size-full object-contain"
                              onError={() => setLogoPreview(null)}
                            />
                          ) : (
                            <ImageIcon className="size-7 text-[#cfd6e2]" />
                          )}
                        </div>
                        {canEdit && (
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#e3e8f0] bg-white px-3 py-2 text-[13px] font-semibold text-[#5b6677] transition-colors hover:border-[#cfd6e2] hover:text-[#1e2f54]">
                            <Upload className="size-4" />
                            اختر صورة
                            <input type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={onLogo} />
                          </label>
                        )}
                      </div>
                      {errors.logo && <p className="mt-1.5 text-xs text-rose-600">{errors.logo}</p>}
                      <p className="mt-1.5 text-[11px] text-[#8a94a6]">PNG أو JPG أو SVG — حتى 2 ميجابايت</p>
                    </div>

                    {/* Name + tax */}
                    <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="اسم المكتب" required error={errors.office_name} className="sm:col-span-2">
                        <Input value={data.office_name} onChange={(e) => setData('office_name', e.target.value)} placeholder="مكتب أحمد العمري للمحاماة" error={!!errors.office_name} disabled={!canEdit} />
                      </FormField>
                      <FormField label="الرقم الضريبي" required error={errors.tax_number} helper="15 رقماً">
                        <Input value={data.tax_number} onChange={(e) => setData('tax_number', e.target.value)} placeholder="3XXXXXXXXXXXXXX" dir="ltr" maxLength={15} error={!!errors.tax_number} disabled={!canEdit} />
                      </FormField>
                    </div>
                  </div>
                </FormSection>
              </motion.div>

              {/* Contact */}
              <motion.div variants={RISE}>
                <FormSection icon={<MapPin className="size-[18px]" />} title="بيانات التواصل والعنوان" description="تظهر على الفواتير والعقود الرسمية">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="رقم الهاتف" error={errors.phone}>
                      <Input value={data.phone} onChange={(e) => setData('phone', e.target.value)} placeholder="+966 1X XXX XXXX" dir="ltr" error={!!errors.phone} disabled={!canEdit} />
                    </FormField>
                    <FormField label="البريد الإلكتروني" error={errors.email}>
                      <Input type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} placeholder="office@firm.sa" dir="ltr" error={!!errors.email} disabled={!canEdit} />
                    </FormField>
                    <FormField label="العنوان التفصيلي" error={errors.address} className="sm:col-span-2">
                      <Textarea value={data.address} onChange={(e) => setData('address', e.target.value)} placeholder="المملكة العربية السعودية، الرياض، شارع..." rows={2} disabled={!canEdit} />
                    </FormField>
                  </div>
                </FormSection>
              </motion.div>

              {/* Bank */}
              <motion.div variants={RISE}>
                <FormSection
                  icon={<Landmark className="size-[18px]" />}
                  title="بيانات الحساب البنكي"
                  description="تظهر في فواتير العملاء لتسهيل التحويل البنكي"
                  iconClass="bg-[#f6edd2] text-[#b8902a]"
                  className={cn((data.bank_name || data.bank_iban) && 'ring-1 ring-[#c9a227]/30')}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="اسم البنك" error={errors.bank_name}>
                      <Input value={data.bank_name} onChange={(e) => setData('bank_name', e.target.value)} placeholder="البنك الأهلي السعودي" error={!!errors.bank_name} disabled={!canEdit} />
                    </FormField>
                    <FormField label="رقم الآيبان (IBAN)" error={errors.bank_iban} helper="يبدأ بـ SA ويتبعه 22 رقماً">
                      <Input value={data.bank_iban} onChange={(e) => setData('bank_iban', e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="SA0000000000000000000000" dir="ltr" maxLength={24} error={!!errors.bank_iban} disabled={!canEdit} />
                    </FormField>
                  </div>
                </FormSection>
              </motion.div>

              {canEdit && (
                <motion.div variants={RISE}>
                  <FormActions submitLabel="حفظ الإعدادات" submitIcon={<Save className="size-4" />} processing={processing} />
                </motion.div>
              )}
            </motion.div>
          </form>
        </PageShell>
      </PageWrapper>
    </AppLayout>
  )
}
