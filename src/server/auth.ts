import { randomBytes, createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import {
  User,
  ClientProfile,
  Session,
  AuthToken,
  RateLimit,
  ActivityLog,
} from './models'
import {
  email,
  password,
  required,
  string,
  invariant,
  json,
  HttpError,
} from './http'
import { sendMail } from './mail'
import type { Role } from '@/lib/domain'

export type Actor = {
  _id: mongoose.Types.ObjectId
  name: string
  email: string
  role: Role
  phone: string
  active: boolean
  available: boolean
}
const COOKIE = 'oem_session'
const DAY = 86400000
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
const token = () => randomBytes(32).toString('base64url')
const safeUser = (user: Actor) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  available: user.available,
})
export async function rateLimit(key: string, limit = 10, minutes = 15) {
  const window = Math.floor(Date.now() / (minutes * 60_000))
  const query = { key: hash(key + ':' + window) }
  let record
  try {
    record = await RateLimit.findOneAndUpdate(
      query,
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((window + 1) * minutes * 60_000) },
      },
      { upsert: true, new: true },
    )
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error
    record = await RateLimit.findOneAndUpdate(
      query,
      { $inc: { count: 1 } },
      { new: true },
    )
  }
  invariant(
    record && record.count <= limit,
    429,
    'Too many attempts. Please try again later.',
  )
}
export async function getActor(request: NextRequest): Promise<Actor> {
  const value = request.cookies.get(COOKIE)?.value
  invariant(value, 401, 'Please sign in.')
  const session = await Session.findOne({
    tokenHash: hash(value),
    expiresAt: { $gt: new Date() },
  })
  invariant(session, 401, 'Your session has expired. Please sign in.')
  const user = await User.findOne({
    _id: session.user,
    active: true,
    verifiedAt: { $exists: true },
  })
  invariant(user, 401, 'Your account is unavailable.')
  return user
}
export function allow(actor: Actor, ...roles: Role[]) {
  invariant(
    roles.includes(actor.role),
    403,
    'You do not have permission for this action.',
  )
}
export async function issueAuthEmail(
  user: { _id: mongoose.Types.ObjectId; email: string },
  purpose: 'verify' | 'reset' | 'invite',
) {
  const value = token()
  await AuthToken.create({
    user: user._id,
    tokenHash: hash(value),
    purpose,
    expiresAt: new Date(Date.now() + (purpose === 'reset' ? 3600000 : DAY)),
  })
  const mode = purpose === 'verify' ? 'verify' : 'reset'
  const link = new URL('/account/' + mode, process.env.APP_URL)
  link.searchParams.set('token', value)
  await sendMail(
    user.email,
    purpose === 'verify'
      ? 'Verify your OEM account'
      : 'Set your OEM account password',
    'Use this link to ' +
      (purpose === 'verify' ? 'verify your email' : 'set your password') +
      ':\n' +
      link.toString() +
      '\nIf you did not request this, ignore this email.',
  )
}
const registerSchema = z
  .object({
    name: required(),
    email,
    password,
    phone: required(50),
    type: z.enum(['insurance', 'public']),
    company: string().optional().default(''),
    address: string(500).optional().default(''),
  })
  .refine((v) => v.type !== 'insurance' || v.company.length > 0, {
    message: 'Company name is required.',
    path: ['company'],
  })
export async function authRoute(request: NextRequest, action: string) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
    'unknown'
  if (action === 'me' && request.method === 'GET') {
    const actor = await getActor(request)
    return NextResponse.json({ user: safeUser(actor) })
  }
  invariant(request.method === 'POST', 405, 'Method not allowed.')
  if (action === 'logout') {
    const value = request.cookies.get(COOKIE)?.value
    if (value) await Session.deleteOne({ tokenHash: hash(value) })
    const res = NextResponse.json({ message: 'Signed out.' })
    res.cookies.delete(COOKIE)
    return res
  }
  await rateLimit('auth-ip:' + ip, 60)
  if (action === 'register') {
    const input = await json(request, registerSchema)
    await rateLimit('register:' + input.email, 3, 60)
    const existing = await User.findOne({ email: input.email })
    invariant(
      !existing,
      409,
      'An account already exists. Sign in or request a verification email.',
    )
    const passwordHash = await bcrypt.hash(input.password, 12)
    const user = await mongoose.connection.transaction(async (session) => {
      const [user] = await User.create(
        [
          {
            name: input.name,
            email: input.email,
            phone: input.phone,
            role: 'client',
            passwordHash,
          },
        ],
        { session },
      )
      await ClientProfile.create(
        [
          {
            user: user._id,
            type: input.type,
            company: input.company,
            address: input.address,
          },
        ],
        { session },
      )
      await ActivityLog.create(
        [{ actor: user._id, action: 'Client registered', visibility: 'admin' }],
        { session },
      )
      return user
    })
    try {
      await issueAuthEmail(user, 'verify')
    } catch {
      return NextResponse.json(
        {
          message:
            'Account created. Verification email could not be sent. Request a new verification email when the mail service is available.',
        },
        { status: 201 },
      )
    }
    return NextResponse.json(
      { message: 'Account created. Check your email to verify your account.' },
      { status: 201 },
    )
  }
  if (action === 'login') {
    const input = await json(
      request,
      z.object({ email, password: z.string().max(256) }),
    )
    await rateLimit('login:' + input.email, 10)
    const user = await User.findOne({ email: input.email }).select(
      '+passwordHash',
    )
    const valid = await bcrypt.compare(
      input.password,
      user?.passwordHash ||
        '$2b$12$C6UzMDM.H6dfI/f/IKcEe.1rj1q9HEvJT4HOUz4D8dNkHkOVo5.5a',
    )
    invariant(user && valid && user.active, 401, 'Invalid email or password.')
    invariant(user.verifiedAt, 403, 'Verify your email before signing in.')
    const value = token()
    const expiresAt = new Date(Date.now() + 7 * DAY)
    await Session.create({ user: user._id, tokenHash: hash(value), expiresAt })
    const res = NextResponse.json({ user: safeUser(user) })
    res.cookies.set(COOKIE, value, {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === 'production' &&
        new URL(process.env.APP_URL || request.url).protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    })
    return res
  }
  if (action === 'forgot' || action === 'resend') {
    const input = await json(request, z.object({ email }))
    await rateLimit(action + ':' + input.email, 3, 60)
    const user = await User.findOne({ email: input.email, active: true })
    if (
      user &&
      ((action === 'forgot' && user.verifiedAt) ||
        (action === 'resend' && !user.verifiedAt))
    ) {
      try {
        await issueAuthEmail(
          user,
          action === 'forgot'
            ? 'reset'
            : user.role === 'client'
              ? 'verify'
              : 'invite',
        )
      } catch {
        console.error('Account email could not be sent')
      }
    }
    return NextResponse.json({
      message:
        'If the account is eligible, an email with instructions will be sent.',
    })
  }
  if (action === 'verify' || action === 'reset') {
    const input =
      action === 'verify'
        ? await json(request, z.object({ token: required(128) }))
        : await json(request, z.object({ token: required(128), password }))
    const passwordHash =
      'password' in input
        ? await bcrypt.hash(String(input.password), 12)
        : undefined
    await mongoose.connection.transaction(async (session) => {
      const record = await AuthToken.findOneAndDelete(
        {
          tokenHash: hash(input.token),
          purpose: {
            $in: action === 'verify' ? ['verify'] : ['reset', 'invite'],
          },
          expiresAt: { $gt: new Date() },
        },
        { session },
      )
      invariant(record, 400, 'This link is invalid or has expired.')
      const user = await User.findOne({
        _id: record.user,
        active: true,
      }).session(session)
      invariant(user, 400, 'Account unavailable.')
      if (record.purpose === 'verify' || record.purpose === 'invite')
        user.verifiedAt = new Date()
      if (passwordHash) {
        user.passwordHash = passwordHash
        await Session.deleteMany({ user: user._id }, { session })
      }
      await user.save({ session })
      await AuthToken.deleteMany(
        { user: user._id, purpose: record.purpose },
        { session },
      )
    })
    return NextResponse.json({
      message:
        action === 'verify'
          ? 'Email verified. You can now sign in.'
          : 'Password updated. You can now sign in.',
    })
  }
  throw new HttpError(404, 'Endpoint not found.')
}
