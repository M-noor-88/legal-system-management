import { Link } from '@inertiajs/react'
import { Building2, ChevronLeft, CircleAlert, Landmark, User as UserIcon, UserCheck, Wallet } from 'lucide-react'
import { Card, CardHead, Code, Initial } from '@/Components/dashboard/kit'
import { TEXT_LINK } from '@/Components/ui/buttonStyles'
import { useLookup } from '@/lib/lookups'
import { usePermissions } from '@/lib/permissions'
import { countNoun, formatAmount, formatDay, lateBy } from '@/lib/format'
import { CASES } from '@/lib/cases'
import { cn } from '@/lib/utils'
import type { CaseFees, CaseIdentity, CaseNoteRow, CasePartyRow, CaseTeamRow } from '@/types/cases'

const ROW = 'flex items-center gap-3 px-4 py-3 [&+&]:border-t [&+&]:border-line-2'
const NAME = 'block truncate font-extrabold text-ink'
const META = 'text-[12px] text-subtle'
const SEC = 'px-4 pb-1.5 pt-3.5 text-[11px] font-extrabold tracking-[0.04em] text-muted'

function Tile({ kind }: { kind: 'company' | 'individual' | 'government' | string }) {
  const company = kind === 'company'
  const gov = kind === 'government'
  return (
    <span aria-hidden="true" className={cn(
      'grid size-[38px] shrink-0 place-items-center rounded-[10px] border [&>svg]:size-[18px]',
      company ? 'border-gold-100 bg-gold-50 text-gold-700' : gov ? 'border-line bg-line-2 text-ink-2' : 'border-navy-100 bg-navy-50 text-navy-700',
    )}>
      {company ? <Building2 /> : gov ? <Landmark /> : <UserIcon />}
    </span>
  )
}

/** «الموكّل» and «الخصم» — who we act for, and who stands against them. */
export function PartiesCard({ c, parties, onAllParties }: {
  c: CaseIdentity
  parties: CasePartyRow[]
  onAllParties: () => void
}) {
  const clientRoles = useLookup('client_role')
  const partyRoles = useLookup('party_role')
  const partyTypes = useLookup('party_type')

  const facing = c.client_role === 'defendant' ? ['plaintiff'] : c.client_role === 'plaintiff' ? ['defendant'] : ['plaintiff', 'defendant']
  const opponent = parties.find((p) => !p.isClient && facing.includes(p.role)) ?? null
  const client = c.client
  const others = c.otherCases

  return (
    <Card weight="soft" className="overflow-hidden">
      <h2 className={SEC}>الموكّل</h2>
      {client && (
        <div className={ROW}>
          <Tile kind={client.type} />
          <div className="min-w-0 flex-1">
            {client.canView
              ? <Link href={`/clients/${client.id}`} className={cn(NAME, 'hover:text-navy-700 hover:underline hover:underline-offset-[3px]')}>{client.name}</Link>
              : <span className={NAME}>{client.name}</span>}
            <span className={META}>
              {clientRoles.label(c.client_role)}
              {client.phone && <> · <a href={`tel:${client.phone}`} dir="ltr" className="inline-block hover:text-navy-700 hover:underline">{client.phone}</a></>}
              {client.authorized_person && <> · المفوَّض {client.authorized_person}</>}
            </span>
          </div>
        </div>
      )}
      {others.total > 0 && (
        <div className="grid gap-1 px-4 pb-3 text-[12px] text-muted">
          <span>{others.total === 1 ? 'قضية أخرى للعميل:' : `للعميل ${countNoun(others.total, CASES)} أخرى:`}</span>
          {others.items.map((o) => (
            <span key={o.id} className="flex min-w-0 items-center gap-1.5">
              <Code href={`/cases/${o.id}`}>{o.number}</Code><span className="truncate">{o.subject}</span>
            </span>
          ))}
          {others.total > others.items.length && client && (
            <Link href={`/cases?client_id=${client.id}&status=all`} className={TEXT_LINK}>
              كل قضايا العميل <ChevronLeft className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <h2 className={cn(SEC, 'border-t border-line-2')}>الخصم</h2>
      {opponent ? (
        <div className={ROW}>
          <Tile kind={opponent.type} />
          <div className="min-w-0 flex-1">
            <span className={NAME}>{opponent.name}</span>
            <span className={META}>
              {[
                partyRoles.label(opponent.role),
                partyTypes.label(opponent.type),
              ].join(' · ')}
              {opponent.phone && <> · <span dir="ltr" className="inline-block">{opponent.phone}</span></>}
              {' · '}{opponent.lawyer_name ? `محامي الطرف: ${opponent.lawyer_name}` : 'بلا محامٍ مسجّل'}
            </span>
          </div>
        </div>
      ) : (
        <p className="px-4 pb-3 text-[12.5px] text-subtle">لم يُسجَّل خصم بعد.</p>
      )}
      <div className="flex items-center border-t border-line-2 px-4 py-2.5 print:hidden">
        <button type="button" onClick={onAllParties} className={TEXT_LINK}>
          كل الأطراف <ChevronLeft className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </Card>
  )
}

/** «الأتعاب» (FIN-04) — the case's fee contract, what is collected, and what is late. */
export function FeesCard({ fees, canRegisterReceipt }: { fees: CaseFees; canRegisterReceipt: boolean }) {
  const contractTypes = useLookup('contract_type')
  const canViewContract = usePermissions().can('finance.contracts.view')

  return (
    <Card weight="soft" labelledBy="cf-fees">
      <CardHead id="cf-fees" tone="success" icon={<Wallet className="size-4" />} title="الأتعاب" />
      <div className="grid gap-3 px-4 py-3.5">
        {fees.contracts.length === 0 && (
          <p className="text-[12.5px] text-subtle">لا عقد أتعاب مرتبط بهذه القضية.</p>
        )}
        {fees.contracts.map((f) => {
          const pct = f.total > 0 ? Math.min(100, Math.round((f.collected / f.total) * 100)) : 0
          return (
            <div key={f.id} className="grid gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0">
                  <Code href={canViewContract ? `/finance/contracts/${f.id}` : null}>{f.number}</Code>
                  <span className="ms-1.5 text-[12px] text-subtle">
                    {contractTypes.label(f.type)} · {countNoun(f.installments, { one: 'دفعة واحدة', two: 'دفعتان', few: 'دفعات', many: 'دفعة' })}
                  </span>
                </span>
                <span dir="ltr" className="font-extrabold tabular-nums text-ink">{formatAmount(f.total)}</span>
              </div>
              <div role="meter" aria-label={`نسبة التحصيل من ${f.number}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1.5 overflow-hidden rounded bg-line-2">
                <span className="block h-full rounded bg-success" style={{ width: `${pct}%` }} />
              </div>
              <div className="text-[12px] text-muted">
                محصّل <b dir="ltr" className="tabular-nums text-success">{formatAmount(f.collected)}</b>
                {' · '}متبقٍّ <b dir="ltr" className={cn('tabular-nums', f.remaining > 0 ? 'text-danger' : 'text-ink-2')}>{formatAmount(f.remaining)}</b>
              </div>
            </div>
          )
        })}
        {fees.overdue.map((i) => (
          <div key={i.id} className="flex items-start gap-2 rounded-[10px] border border-danger-line bg-danger-soft px-2.5 py-2 text-[12px] text-danger">
            <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <b dir="ltr">{i.number}</b> متأخرة {lateBy(i.days)}
              {' — '}
              <Link href={canRegisterReceipt ? `/finance/invoices/${i.id}?receipt=1` : `/finance/invoices/${i.id}`} className="font-bold underline underline-offset-2 hover:text-navy-800">
                {canRegisterReceipt ? 'تسجيل سند' : 'فتح الفاتورة'}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

/** «الفريق» — the responsible lawyer, then the members. */
export function TeamCard({ lawyer, team }: { lawyer: CaseIdentity['lawyer']; team: CaseTeamRow[] }) {
  return (
    <Card weight="soft" labelledBy="cf-team">
      <CardHead id="cf-team" icon={<UserCheck className="size-4" />} title="الفريق" />
      {lawyer && (
        <div className={ROW}>
          <Initial size="md" name={lawyer.name} />
          <div className="min-w-0 flex-1"><span className={NAME}>{lawyer.name}</span><span className={META}>المحامي المسؤول</span></div>
        </div>
      )}
      {team.filter((m) => m.user && m.user.id !== lawyer?.id).map((m) => (
        <div key={m.id} className={ROW}>
          <Initial size="md" name={m.user?.name} />
          <div className="min-w-0 flex-1">
            <span className={NAME}>{m.user?.name}</span>
            <span className={META}>{[m.role, m.since && `منذ ${formatDay(m.since)}`].filter(Boolean).join(' · ') || 'عضو في الفريق'}</span>
          </div>
        </div>
      ))}
    </Card>
  )
}

/** «آخر ملاحظة» — quiet, read in passing. */
export function LastNoteCard({ note, onAll }: { note: CaseNoteRow; onAll: () => void }) {
  return (
    <section aria-labelledby="cf-last-note" className="rounded-xl border border-line-2 bg-surface-2">
      <h2 id="cf-last-note" className={SEC}>آخر ملاحظة</h2>
      <div className="px-4 pb-3.5">
        <p className="line-clamp-4 whitespace-pre-line border-s-2 border-gold-500/55 ps-3 text-[13px] leading-[1.85] text-ink">{note.content}</p>
        <div className="mt-1 text-[11.5px] text-subtle">
          {[note.author?.name, note.date && formatDay(note.date)].filter(Boolean).join(' · ')}
          {' · '}
          <button type="button" onClick={onAll} className={cn(TEXT_LINK, 'text-[11.5px] print:hidden')}>كل الملاحظات</button>
        </div>
      </div>
    </section>
  )
}
