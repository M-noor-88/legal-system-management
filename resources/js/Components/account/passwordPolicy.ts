/**
 * The password policy in words — `Password::defaults()` in AppServiceProvider
 * is the rule; this is only what every password field says under it.
 */
export const PASSWORD_HINT = '10 أحرف على الأقل، فيها حروف وأرقام.'

/** The same policy, checked in the browser for a live hint only — the server decides. */
export function meetsPasswordPolicy(pw: string): boolean {
  return pw.length >= 10 && /\p{L}/u.test(pw) && /\d/.test(pw)
}
