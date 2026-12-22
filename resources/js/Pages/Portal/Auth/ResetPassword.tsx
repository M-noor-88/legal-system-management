import { ResetPasswordForm } from '@/Components/account/ResetPasswordForm'

export default function PortalResetPassword({ token, email }: { token: string; email: string }) {
  return <ResetPasswordForm area="portal" token={token} email={email} />
}
