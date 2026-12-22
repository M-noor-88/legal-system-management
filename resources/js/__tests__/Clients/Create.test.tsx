import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ClientCreate from '@/Pages/Clients/Create'
import { clientPayload, passwordStrength, type ClientFormData } from '@/Components/domain/ClientForm'

/* A useForm that really holds state, so typing and switching can be tested,
   and that records what `transform()` would send. */
const sent = vi.hoisted(() => ({ calls: [] as { method: string; url: string; payload: Record<string, unknown> }[] }))

vi.mock('@inertiajs/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@inertiajs/react')>()
  const React = await import('react')
  return {
    ...actual,
    Head: () => null,
    usePage: vi.fn(() => ({
      props: { auth: { user: { id: '1', name: 'مدير', role: 'x', is_active: true, permissions: {} } }, flash: {} },
      url: '/clients/create', component: 'Clients/Create',
    })),
    router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), on: vi.fn(() => vi.fn()) },
    useForm: <T extends Record<string, unknown>>(initial: T) => {
      const [data, setState] = React.useState<T>(initial)
      const transform = React.useRef((d: T) => d as unknown)
      return {
        data,
        setData: (key: unknown, value?: unknown) => {
          if (typeof key === 'function') setState(key as (d: T) => T)
          else if (typeof key === 'object') setState(key as T)
          else setState((d) => ({ ...d, [key as string]: value }))
        },
        errors: {},
        processing: false,
        transform: (fn: (d: T) => unknown) => { transform.current = fn },
        post: (url: string) => sent.calls.push({ method: 'post', url, payload: transform.current(data) as Record<string, unknown> }),
        put: (url: string) => sent.calls.push({ method: 'put', url, payload: transform.current(data) as Record<string, unknown> }),
      }
    },
  }
})

const cities = [{ value: 'riyadh', name: 'الرياض' }, { value: 'jeddah', name: 'جدة' }]
const props = (canOpenCase = true) => ({ auth: { user: null }, flash: {}, cities, canOpenCase }) as unknown as React.ComponentProps<typeof ClientCreate>

beforeEach(() => { sent.calls = [] })

describe('Clients/Create — one form for both kinds', () => {
  it('opens on a company with every label tied to its control', () => {
    render(<ClientCreate {...props()} />)

    expect(screen.getByRole('heading', { level: 1, name: 'عميل جديد' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /شركة أو منشأة/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText(/الاسم التجاري/)).toBeInTheDocument()
    expect(screen.getByLabelText(/الرقم الضريبي/)).toBeInTheDocument()
    expect(screen.getByLabelText(/اسم المسؤول لدى الشركة/)).toBeInTheDocument()
    expect(screen.getByLabelText(/الجوال/)).toHaveAttribute('placeholder', '0501234567')
  })

  it('switches the identity fields with the type', () => {
    render(<ClientCreate {...props()} />)
    fireEvent.click(screen.getByRole('radio', { name: /فرد/ }))

    expect(screen.getByLabelText(/الاسم الكامل/)).toBeInTheDocument()
    expect(screen.getByLabelText(/رقم الهوية الوطنية/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/الاسم التجاري/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/الرقم الضريبي/)).not.toBeInTheDocument()
  })

  it('previews the client live and ticks the checklist', () => {
    render(<ClientCreate {...props()} />)
    expect(screen.getByTestId('preview-name')).toHaveTextContent('الاسم التجاري')

    fireEvent.change(screen.getByLabelText(/الاسم التجاري/), { target: { value: 'شركة الأفق' } })
    fireEvent.change(screen.getByLabelText(/المدينة/), { target: { value: 'jeddah' } })

    expect(screen.getByTestId('preview-name')).toHaveTextContent('شركة الأفق')
    expect(screen.getByText('شركة · جدة')).toBeInTheDocument()
    expect(screen.getByText('الاسم التجاري', { selector: 'li span' }).textContent).toContain('مكتمل')
  })

  it('flags a short tax number as it is typed', () => {
    render(<ClientCreate {...props()} />)
    fireEvent.change(screen.getByLabelText(/الرقم الضريبي/), { target: { value: '31055667780' } })
    expect(screen.getByText(/الرقم الضريبي 15 رقماً — أُدخل 11 رقماً/)).toBeInTheDocument()
    expect(screen.getByLabelText(/الرقم الضريبي/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('copies the signatory into the contact name when ticked', () => {
    render(<ClientCreate {...props()} />)
    fireEvent.change(screen.getByLabelText('المفوَّض بالتوقيع'), { target: { value: 'سعود الراشد' } })
    fireEvent.click(screen.getByLabelText('هو نفسه المفوَّض بالتوقيع'))
    expect(screen.getByLabelText(/اسم المسؤول لدى الشركة/)).toHaveValue('سعود الراشد')
  })

  it('reveals the portal password with a generator', () => {
    render(<ClientCreate {...props()} />)
    expect(screen.queryByLabelText(/كلمة المرور الأولى/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'تفعيل بوابة العميل' }))
    expect(screen.getByText('البوابة مفعّلة')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /توليد/ }))

    expect((screen.getByLabelText(/كلمة المرور الأولى/) as HTMLInputElement).value.length).toBeGreaterThanOrEqual(8)
  })

  it('never sends the other kind’s fields (LIT-12)', () => {
    render(<ClientCreate {...props()} />)
    fireEvent.change(screen.getByLabelText(/الرقم الضريبي/), { target: { value: '310556677800003' } })
    fireEvent.click(screen.getByRole('radio', { name: /فرد/ }))
    fireEvent.change(screen.getByLabelText(/الاسم الكامل/), { target: { value: 'خالد العتيبي' } })
    fireEvent.click(screen.getByRole('button', { name: /حفظ العميل/ }))

    expect(sent.calls).toHaveLength(1)
    expect(sent.calls[0].url).toBe('/clients')
    expect(sent.calls[0].payload).not.toHaveProperty('tax_number')
    expect(sent.calls[0].payload).not.toHaveProperty('company_name')
    expect(sent.calls[0].payload).toMatchObject({ type: 'individual', name: 'خالد العتيبي' })
  })

  it('«حفظ وفتح قضية له» sends then=case, and is offered only to who may open a case', () => {
    const { unmount } = render(<ClientCreate {...props()} />)
    fireEvent.click(screen.getByRole('button', { name: /حفظ وفتح قضية له/ }))
    expect(sent.calls[0].payload).toMatchObject({ then: 'case' })
    unmount()

    render(<ClientCreate {...props(false)} />)
    expect(screen.queryByRole('button', { name: /حفظ وفتح قضية له/ })).not.toBeInTheDocument()
  })
})

describe('clientPayload / passwordStrength', () => {
  const base: ClientFormData = {
    type: 'company', name: 'م', national_id: '1234567890', company_name: 'ش', commercial_reg: '1', tax_number: '3',
    authorized_person: 'ف', phone: '05', email: 'a@b.sa', city: 'riyadh', status: 'active',
    portal_active: false, portal_password: '', portal_password_confirmation: '', notes: '',
  }

  it('drops the individual fields from a company and the company fields from an individual', () => {
    expect(clientPayload(base)).not.toHaveProperty('national_id')
    const person = clientPayload({ ...base, type: 'individual' })
    for (const k of ['company_name', 'commercial_reg', 'tax_number', 'authorized_person']) expect(person).not.toHaveProperty(k)
    expect(person).toHaveProperty('national_id', '1234567890')
  })

  it('grades a password without ever blocking it', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abc')).toBe(1)
    // Under the server's 10 is «قصيرة جداً» whatever it holds (SEC-15).
    expect(passwordStrength('Abcdefg1')).toBe(1)
    expect(passwordStrength('abcdefghij')).toBe(2)
    expect(passwordStrength('Abcdefgh12')).toBe(3)
    expect(passwordStrength('Rw#7kQ29mX')).toBe(4)
  })
})
