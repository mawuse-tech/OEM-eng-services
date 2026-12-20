'use client'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { api } from '@/lib/api'
import { formatTitleCase } from '@/lib/formatters'
import { Brand, Button, ErrorState, Field, Select } from './portal-ui'

const copy: Record<string, [string, string, string]> = {
  login: [
    'Welcome back',
    'Sign in to manage surveys, claims and documents.',
    'Sign in',
  ],
  register: [
    'Create your client account',
    'Request assessments and follow the progress of your surveys.',
    'Create account',
  ],
  forgot: [
    'Forgot your password?',
    'Enter your email to receive password reset instructions.',
    'Send reset link',
  ],
  resend: [
    'Verify your email',
    'Request a new verification or staff invitation email.',
    'Send verification email',
  ],
  reset: [
    'Set a new password',
    'Choose a strong password for your OEM account.',
    'Set password',
  ],
  verify: [
    'Verify your email',
    'Confirm your email address to activate your account.',
    'Verify email',
  ],
}
export default function AccountForm({
  mode,
  token,
}: {
  mode: string
  token: string
}) {
  const router = useRouter(),
    [type, setType] = useState('public'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('')
  const [title, subtitle, button] = copy[mode]
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    const data = Object.fromEntries(new FormData(e.currentTarget))
    for (const key of ['name', 'company']) {
      if (typeof data[key] === 'string') data[key] = formatTitleCase(data[key])
    }
    try {
      const result = await api<{ message?: string }>('auth/' + mode, 'POST', {
        ...data,
        ...(['reset', 'verify'].includes(mode) ? { token } : {}),
      })
      if (mode === 'login') {
        router.replace('/portal')
        router.refresh()
      } else setSuccess(result.message || 'Success.')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="portal account-shell">
      <aside className="account-side">
        <Brand light />
        <div>
          <span className="text-[#e8a36a] text-sm font-semibold tracking-widest uppercase">
            Client & staff portal
          </span>
          <h1>
            Engineering expertise.
            <br />
            Connected claims.
          </h1>
          <p>
            Manage vehicle inspections, survey findings and technical reports in
            one secure workspace.
          </p>
        </div>
        <div className="flex gap-3 items-center text-slate-300 text-sm">
          <ShieldCheck size={20} /> Secure access to your OEM documents
        </div>
      </aside>
      <section className="account-main">
        <Link href="/" className="p-text-link flex items-center gap-2">
          <ArrowLeft size={16} /> Back to website
        </Link>
        <div className="account-form">
          <div className="md:hidden mb-8">
            <Brand />
          </div>
          <h1>{title}</h1>
          <p className="text-slate-500 mb-7">{subtitle}</p>
          {error && <ErrorState message={error} />}
          {success ? (
            <div className="p-success">
              {success}
              <Link href="/account/login" className="p-text-link block mt-4">
                Back to sign in →
              </Link>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={submit}>
              {mode === 'register' && (
                <>
                  <Select
                    label="Account type"
                    name="type"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                  >
                    <option value="public">Individual / general public</option>
                    <option value="insurance">Insurance company</option>
                  </Select>
                  <Field
                    label="Full name"
                    name="name"
                    required
                    autoComplete="name"
                    titleCase
                  />
                  {type === 'insurance' && (
                    <Field
                      label="Company name"
                      name="company"
                      required
                      autoComplete="organization"
                      titleCase
                    />
                  )}
                  <Field
                    label="Phone"
                    name="phone"
                    type="tel"
                    required
                    autoComplete="tel"
                  />
                  <Field
                    label="Address (optional)"
                    name="address"
                    autoComplete="street-address"
                  />
                </>
              )}
              {!['reset', 'verify'].includes(mode) && (
                <Field
                  label="Email address"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                />
              )}
              {['login', 'register', 'reset'].includes(mode) && (
                <Field
                  label="Password"
                  key={mode}
                  name="password"
                  type="password"
                  required
                  minLength={mode === 'login' ? undefined : 12}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                />
              )}
              {['register', 'reset'].includes(mode) && (
                <p className="text-xs text-slate-500">
                  Use at least 12 characters.
                </p>
              )}
              {mode === 'login' && (
                <Link
                  className="p-text-link block text-right text-sm"
                  href="/account/forgot"
                >
                  Forgot password?
                </Link>
              )}
              <Button className="w-full" busy={busy}>
                {button}
              </Button>
            </form>
          )}
          {mode === 'login' ? (
            <div className="mt-6 text-sm space-y-3">
              <p>
                New client?{' '}
                <Link href="/account/register" className="p-text-link">
                  Create an account
                </Link>
              </p>
              <Link href="/account/resend" className="p-text-link">
                Resend verification or invitation
              </Link>
            </div>
          ) : (
            <Link
              href="/account/login"
              className="p-text-link block mt-6 text-sm"
            >
              Already have an account? Sign in
            </Link>
          )}
        </div>
        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} OEM Engineering Services
        </p>
      </section>
    </main>
  )
}
