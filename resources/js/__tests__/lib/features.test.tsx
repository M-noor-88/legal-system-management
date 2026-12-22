import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

const { usePageMock } = vi.hoisted(() => ({ usePageMock: vi.fn() }))

vi.mock('@inertiajs/react', () => ({ usePage: usePageMock }))

import { useFeatures } from '@/lib/features'
import { usePermissions } from '@/lib/permissions'

function page(props: Record<string, unknown>) {
  usePageMock.mockReturnValue({ props, url: '/dashboard' })
}

function FeatureProbe() {
  const { enabled, permissionEnabled } = useFeatures()
  return (
    <ul>
      <li data-testid="module">{String(enabled('advisory'))}</li>
      <li data-testid="key">{String(permissionEnabled('advisory.requests.viewAny'))}</li>
      <li data-testid="other">{String(permissionEnabled('cases.viewAny'))}</li>
    </ul>
  )
}

function PermissionProbe() {
  const { can, scope } = usePermissions()
  return (
    <ul>
      <li data-testid="can">{String(can('advisory.requests.viewAny'))}</li>
      <li data-testid="scope">{String(scope('advisory.requests.view'))}</li>
      <li data-testid="can-other">{String(can('cases.viewAny'))}</li>
    </ul>
  )
}

describe('useFeatures', () => {
  it('reports a module off when the server says so', () => {
    page({ auth: { user: null }, features: { advisory: false } })
    render(<FeatureProbe />)
    expect(screen.getByTestId('module')).toHaveTextContent('false')
    expect(screen.getByTestId('key')).toHaveTextContent('false')
    // A key outside any gated module is never affected.
    expect(screen.getByTestId('other')).toHaveTextContent('true')
  })

  it('defaults to on when the server shares nothing', () => {
    // An older server, or any response that predates the shared prop. Failing
    // open is right here: the server is authoritative either way, and failing
    // closed would blank the navigation of every deployment on a bad deploy.
    page({ auth: { user: null } })
    render(<FeatureProbe />)
    expect(screen.getByTestId('module')).toHaveTextContent('true')
    expect(screen.getByTestId('key')).toHaveTextContent('true')
  })
})

describe('usePermissions with a disabled module', () => {
  /**
   * ⭐ The case the whole design turns on. `is_super` grants every key it is
   * asked about, so a super admin is the one account that would still be shown
   * the module if the flag were only applied to the permission map.
   */
  it('refuses a disabled module\'s keys even for a super admin', () => {
    page({
      auth: { user: { id: '1', name: 'مدير النظام', role: 'system_admin', permissions: {}, is_super: true } },
      features: { advisory: false },
    })

    render(<PermissionProbe />)

    expect(screen.getByTestId('can')).toHaveTextContent('false')
    expect(screen.getByTestId('scope')).toHaveTextContent('null')
    // Everything outside the module is untouched — super is still super.
    expect(screen.getByTestId('can-other')).toHaveTextContent('true')
  })

  it('grants the same keys to the same super admin when the module is on', () => {
    page({
      auth: { user: { id: '1', name: 'مدير النظام', role: 'system_admin', permissions: {}, is_super: true } },
      features: { advisory: true },
    })

    render(<PermissionProbe />)

    expect(screen.getByTestId('can')).toHaveTextContent('true')
    expect(screen.getByTestId('scope')).toHaveTextContent('all')
  })
})
