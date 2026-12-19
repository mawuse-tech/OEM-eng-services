import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextRequest } from 'next/server'
import Portal from '@/components/portal'
import { connectDB } from '@/server/db'
import { getActor } from '@/server/auth'
import { HttpError } from '@/server/http'
export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Management portal',
  robots: { index: false, follow: false },
}
export default async function PortalPage() {
  const jar = await cookies()
  if (!jar.get('oem_session')) redirect('/account/login')
  try {
    await connectDB()
    const actor = await getActor(
      new NextRequest('http://localhost/portal', {
        headers: { cookie: jar.toString() },
      }),
    )
    return (
      <Portal
        actor={{
          _id: String(actor._id),
          name: actor.name,
          email: actor.email,
          role: actor.role,
          phone: actor.phone,
          available: actor.available,
        }}
      />
    )
  } catch (error) {
    if (error instanceof HttpError && error.status === 401)
      redirect('/account/login')
    return (
      <main className="portal p-content">
        <h1 className="p-page-title">Portal unavailable</h1>
        <p>Please try again when the database connection is available.</p>
        <a className="p-text-link" href="/portal">
          Retry
        </a>
      </main>
    )
  }
}
