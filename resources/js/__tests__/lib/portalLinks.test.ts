import { describe, it, expect } from 'vitest'
import { portalLink } from '@/lib/portalLinks'

const ID = '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f'

describe('portalLink', () => {
  it('keeps a portal path as it is', () => {
    expect(portalLink(`/portal/cases/${ID}`)).toBe(`/portal/cases/${ID}`)
    expect(portalLink('/portal/obligations?focus=1')).toBe('/portal/obligations?focus=1')
  })

  it('maps legacy staff links stored before the fix', () => {
    expect(portalLink(`/cases/${ID}`)).toBe(`/portal/cases/${ID}`)
    expect(portalLink(`/hearings/${ID}`)).toBe('/portal/hearings')
    expect(portalLink(`/finance/invoices/${ID}`)).toBe(`/portal/invoices/${ID}`)
  })

  it('neutralises anything else — staff screens, other hosts, empty', () => {
    expect(portalLink('/tasks/1')).toBeNull()
    expect(portalLink(`/cases/${ID}/edit`)).toBeNull()
    expect(portalLink('//evil.example/portal/x')).toBeNull()
    expect(portalLink('https://evil.example/portal/x')).toBeNull()
    expect(portalLink('/portalx')).toBeNull()
    expect(portalLink(undefined)).toBeNull()
    expect(portalLink('')).toBeNull()
  })
})
