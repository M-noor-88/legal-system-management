/**
 * Where a portal notification may take the client.
 *
 * New notifications carry a portal link already (the server picks it by the
 * notifiable). Rows stored before that fix pointed some clients at STAFF
 * screens — `/cases/{id}`, `/hearings/{id}` — which only bounce a client to the
 * staff sign-in. Those legacy paths are mapped to the portal's equivalent; any
 * other non-portal path is neutralised (the item is still marked read, the
 * click simply does not navigate).
 *
 * Only same-origin absolute paths are honoured: never `//host` or a scheme.
 */
const LEGACY: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^\/cases\/([0-9a-f-]{36})\/?$/i, (m) => `/portal/cases/${m[1]}`],
  [/^\/hearings\/[0-9a-f-]{36}\/?$/i, () => '/portal/hearings'],
  [/^\/finance\/invoices\/([0-9a-f-]{36})\/?$/i, (m) => `/portal/invoices/${m[1]}`],
  [/^\/finance\/contracts\/([0-9a-f-]{36})\/?$/i, (m) => `/portal/contracts/${m[1]}`],
]

export function portalLink(link: string | null | undefined): string | null {
  if (!link || !link.startsWith('/') || link.startsWith('//') || link.startsWith('/\\')) return null

  if (link === '/portal' || link.startsWith('/portal/') || link.startsWith('/portal?')) return link

  for (const [pattern, map] of LEGACY) {
    const m = link.match(pattern)
    if (m) return map(m)
  }

  return null
}
