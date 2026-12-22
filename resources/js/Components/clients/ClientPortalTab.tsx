import { Deferred, Link } from '@inertiajs/react'
import { Globe, KeyRound, ShieldOff } from 'lucide-react'
import { Card, CardHead } from '@/Components/dashboard/kit'
import { PanelSkeleton } from '@/Components/record/RecordTabs'
import { SessionManager, type SessionInfo } from '@/Components/shared/SessionManager'
import { btn } from '@/Components/ui/buttonStyles'
import type { ClientIdentity } from '@/types/clients'

/**
 * «البوابة والأجهزة» — whether the client can sign in, why not when they cannot,
 * and (for a holder of `clients.manageSessions` only) the devices signed in.
 *
 * The portal is open only when BOTH gates agree: an account (`portal_active`)
 * and a relationship that admits it — a suspended client is refused at the
 * door even with the switch on (ClientStatus::allowsPortalLogin).
 */
export function ClientPortalTab({ client, canUpdate, canManageSessions, sessions }: {
  client: ClientIdentity
  canUpdate: boolean
  canManageSessions: boolean
  sessions?: SessionInfo[]
}) {
  const suspendedAccount = client.portal_account && !client.portal

  return (
    <div className={canManageSessions ? 'grid grid-cols-1 items-start gap-4 min-[1200px]:grid-cols-2' : 'grid grid-cols-1 gap-4'}>
      <Card weight="soft" labelledBy="cp-state">
        <CardHead
          id="cp-state"
          tone={client.portal ? 'gold' : 'neutral'}
          icon={client.portal ? <Globe className="size-4" /> : <ShieldOff className="size-4" />}
          title={client.portal ? 'الدخول إلى البوابة مفعّل' : 'الدخول إلى البوابة معطّل'}
          subtitle={client.portal
            ? 'يرى العميل قضاياه وجلساته ومستنداته المشارَكة وفواتيره'
            : 'لا يستطيع العميل تسجيل الدخول ولا يرى قضاياه أو فواتيره إلكترونياً'}
        />
        <div className="grid gap-2.5 px-4 py-3.5 text-[13px] leading-[1.8] text-ink-2">
          {client.portal ? (
            <p>يدخل العميل بالبريد <span dir="ltr" className="font-bold">{client.email}</span>. تُغيَّر كلمة المرور أو يُوقف الدخول من «تعديل البيانات».</p>
          ) : suspendedAccount ? (
            <p>للعميل حساب مفعّل، لكنه <b className="text-warning">موقوف</b> — والإيقاف يمنع الدخول وإن كانت البوابة مفعّلة. يُرفع الإيقاف من «تعديل البيانات».</p>
          ) : (
            <p>البوابة تحتاج شرطين معاً: حساب مفعّل <b>و</b>علاقة غير موقوفة. يُفعَّل الحساب من «تعديل البيانات» بتعيين كلمة مرور للبريد <span dir="ltr" className="font-bold">{client.email}</span>.</p>
          )}
          {canUpdate && !client.portal && (
            <div>
              <Link href={`/clients/${client.id}/edit`} className={btn('ghost', 'sm')}>
                <KeyRound aria-hidden="true" />
                {suspendedAccount ? 'تعديل حالة العميل' : 'تفعيل البوابة من تعديل البيانات'}
              </Link>
            </div>
          )}
        </div>
      </Card>

      {canManageSessions && (
        <Deferred data="sessions" fallback={<PanelSkeleton rows={2} />}>
          <SessionManager
            sessions={sessions ?? []}
            canManage={canManageSessions}
            revokeUrl={(id) => `/clients/${client.id}/sessions/${id}`}
            revokeAllUrl={`/clients/${client.id}/sessions`}
          />
        </Deferred>
      )}
    </div>
  )
}
