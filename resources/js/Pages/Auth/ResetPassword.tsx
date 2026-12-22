import { ResetPasswordForm } from '@/Components/account/ResetPasswordForm'

export default function ResetPassword({ token, email }: { token: string; email: string }) {
  return <ResetPasswordForm area="staff" token={token} email={email} />
}
