import { notFound } from 'next/navigation'
import AccountForm from '@/components/account-form'
export const metadata = {
  title: 'Account access',
  robots: { index: false, follow: false },
}
export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>
  searchParams: Promise<{ token?: string }>
}) {
  const { mode } = await params
  const { token } = await searchParams
  if (
    !['login', 'register', 'forgot', 'reset', 'verify', 'resend'].includes(mode)
  )
    notFound()
  return <AccountForm mode={mode} token={token || ''} />
}
