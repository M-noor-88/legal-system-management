/**
 * The user screens' payloads, as UserController shapes them. The role arrives
 * with its display name and its "super" mark — a page never maps a role KEY
 * to a label or a colour of its own.
 */
export interface UserRow {
  id: string
  name: string
  email: string
  role: string
  role_label: string
  role_is_super: boolean
  is_active: boolean
  last_login_at: string | null
}

export interface UserProfile extends UserRow {
  phone: string | null
  must_change_password: boolean
  created_at: string | null
  cases_count: number
  assigned_tasks_count: number
}

/** One kind of work the account still holds (OpenCustody). */
export interface CustodyItem {
  key: 'cases' | 'hearings' | 'tasks' | 'requests' | 'teams' | 'obligations'
  label: string
  count: number
  /** Null when the viewer cannot open that list, or no list filters by it. */
  href: string | null
}

/** A type, not an interface: useListQuery needs it to fit Record<string, …>. */
export type UserFilters = {
  search: string | null
  role: string | null
  is_active: '0' | '1' | null
}

export type RoleOption = { value: string; name: string }
