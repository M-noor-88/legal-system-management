import '@testing-library/jest-dom'
// Explicit, though Vitest also exposes it as a global: tsc does not load the
// Vitest globals types, so every `vi` below was a type error.
import { vi } from 'vitest'

// Mock Inertia router to prevent navigation side-effects in tests
vi.mock('@inertiajs/react', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/react')>()
    return {
        ...actual,
        Head: ({ title }: { title?: string }) => null,
        router: {
            post: vi.fn(),
            get: vi.fn(),
            delete: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            visit: vi.fn(),
            reload: vi.fn(),
            // Inertia's event subscription returns its own unsubscribe function.
            on: vi.fn(() => vi.fn()),
        },
        useForm: <T extends Record<string, unknown>>(initialData: T) => ({
            data: initialData,
            setData: vi.fn((key: string, value: unknown) => {}),
            post: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            delete: vi.fn(),
            errors: {} as Partial<Record<keyof T, string>>,
            processing: false,
            reset: vi.fn(),
            clearErrors: vi.fn(),
            transform: vi.fn(),
            wasSuccessful: false,
            recentlySuccessful: false,
            isDirty: false,
        }),
        usePage: vi.fn(() => ({
            props: {
                auth: { user: { id: '1', name: 'مدير', email: 'admin@test.sa', role: 'office_manager', is_active: true } },
                flash: { success: null, error: null },
                lookups: {
                    case_type: [
                        { value: 'commercial', label: 'تجارية', color: 'blue' },
                        { value: 'labor', label: 'عمالية', color: 'emerald' },
                        { value: 'criminal', label: 'جزائية', color: 'rose' },
                    ],
                    client_role: [
                        { value: 'plaintiff', label: 'مدّعٍ', color: 'blue' },
                        { value: 'defendant', label: 'مدّعى عليه', color: 'rose' },
                        { value: 'third_party', label: 'طرف ثالث', color: 'slate' },
                    ],
                    party_type: [
                        { value: 'individual', label: 'فرد', color: 'blue' },
                        { value: 'company', label: 'شركة', color: 'violet' },
                        { value: 'government', label: 'حكومي', color: 'slate' },
                    ],
                    party_role: [
                        { value: 'plaintiff', label: 'مدّعٍ', color: 'blue' },
                        { value: 'defendant', label: 'مدّعى عليه', color: 'rose' },
                        { value: 'third_party', label: 'طرف ثالث', color: 'slate' },
                        { value: 'witness', label: 'شاهد', color: 'amber' },
                        { value: 'expert', label: 'خبير', color: 'emerald' },
                    ],
                    client_type: [
                        { value: 'individual', label: 'فرد', color: 'blue' },
                        { value: 'company', label: 'شركة', color: 'violet' },
                    ],
                    hearing_type: [
                        { value: 'preliminary', label: 'تمهيدية', color: 'blue' },
                        { value: 'pleading', label: 'مرافعة', color: 'violet' },
                        { value: 'judgment', label: 'نطق بالحكم', color: 'amber' },
                        { value: 'appeal', label: 'استئناف', color: 'gold' },
                        { value: 'execution', label: 'تنفيذ', color: 'rose' },
                    ],
                    hearing_result: [
                        { value: 'heard', label: 'تم سماع المرافعة', color: 'blue' },
                        { value: 'postponed', label: 'تأجيل', color: 'amber' },
                        { value: 'reserved', label: 'حجز للحكم', color: 'gold' },
                        { value: 'judgment_issued', label: 'النطق بالحكم', color: 'emerald' },
                    ],
                    client_attendance: [
                        { value: 'present', label: 'حاضر', color: 'emerald' },
                        { value: 'absent', label: 'غائب', color: 'rose' },
                        { value: 'represented', label: 'ممثَّل بوكيل', color: 'amber' },
                    ],
                    contract_type: [
                        { value: 'fixed', label: 'مبلغ مقطوع', color: 'blue' },
                        { value: 'percentage', label: 'نسبة من المحكوم به', color: 'emerald' },
                        { value: 'hourly', label: 'بالساعة', color: 'amber' },
                        { value: 'mixed', label: 'مختلط', color: 'violet' },
                    ],
                    payment_method: [
                        { value: 'bank_transfer', label: 'تحويل بنكي', color: 'blue' },
                        { value: 'mada', label: 'شبكة مدى', color: 'violet' },
                        { value: 'cash', label: 'نقداً', color: 'emerald' },
                        { value: 'check', label: 'شيك بنكي', color: 'slate' },
                    ],
                    task_priority: [
                        { value: 'high', label: 'عالية', color: 'rose' },
                        { value: 'medium', label: 'متوسطة', color: 'amber' },
                        { value: 'low', label: 'منخفضة', color: 'slate' },
                    ],
                },
            },
            url: '/',
            component: 'Test',
            version: null,
            scrollRegions: [],
            rememberedState: {},
        })),
    }
})
