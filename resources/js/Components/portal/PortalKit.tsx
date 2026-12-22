/**
 * PortalKit — the client-portal surface of the shared premium design language.
 *
 * The primitives now live in `@/Components/shared/DetailKit` (used by both staff
 * and portal pages). This module re-exports them under the portal's historical
 * names so existing portal pages keep working unchanged.
 */
export {
  CARD,
  DOTS,
  T,
  BTN,
  STACK,
  RISE,
  fmtDate,
  fmtDateTime,
  Money,
  Badge,
  CardHead,
  KV,
  FieldCard,
  InfoNote,
  Hero,
  HeroAmount,
  StatCard,
  PageHead as PortalPageHead,
  Empty as PortalEmpty,
} from '@/Components/shared/DetailKit'
