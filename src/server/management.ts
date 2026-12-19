import mongoose from 'mongoose'
import { z } from 'zod'
import { STATUS } from '@/lib/domain'
import { type Actor, allow, issueAuthEmail } from './auth'
import { claimScope, settings, log } from './claims'
import {
  User,
  ClientProfile,
  Claim,
  SurveyFindings,
  Invoice,
  Report,
  ActivityLog,
  Notification,
  ApplicationSettings,
  Session,
} from './models'
import { email, id, invariant, required, string } from './http'
import { settingsSchema } from './validation'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'

export async function dashboard(actor: Actor) {
  const scope = claimScope(actor)
  const groups = await Claim.aggregate([
    { $match: scope },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ])
  const counts = Object.fromEntries(
    STATUS.map((status) => [
      status,
      groups.find((g) => g._id === status)?.count || 0,
    ]),
  ) as Record<(typeof STATUS)[number], number>
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const claimIds = await Claim.find(scope).distinct('_id')
  const invoiceScope = { claim: { $in: claimIds }, state: 'final' }
  const invoiceRows = await Invoice.find(invoiceScope)
    .select('currency total paymentStatus paidAmount date')
    .lean()
  const monthly = new Map<
    string,
    { month: string; currency: string; invoiced: number; received: number }
  >()
  const outstanding: Record<string, number> = {},
    revenue: Record<string, number> = {}
  for (const invoice of invoiceRows) {
    revenue[invoice.currency] = (revenue[invoice.currency] || 0) + invoice.total
    if (invoice.date) {
      const month = new Date(invoice.date).toISOString().slice(0, 7),
        key = month + ':' + invoice.currency
      const bucket = monthly.get(key) || {
        month,
        currency: invoice.currency,
        invoiced: 0,
        received: 0,
      }
      bucket.invoiced += invoice.total
      bucket.received +=
        invoice.paymentStatus === 'Paid'
          ? invoice.total
          : invoice.paidAmount || 0
      monthly.set(key, bucket)
    }
    if (invoice.paymentStatus !== 'Paid')
      outstanding[invoice.currency] =
        (outstanding[invoice.currency] || 0) +
        Math.max(0, invoice.total - (invoice.paidAmount || 0))
  }
  const sum = (...statuses: (typeof STATUS)[number][]) =>
    statuses.reduce((n, s) => n + counts[s], 0)
  const active = total - sum(STATUS[10], STATUS[11])
  const money = (values: Record<string, number>) =>
    Object.entries(values)
      .map(
        ([currency, value]) =>
          currency +
          ' ' +
          value.toLocaleString('en-GH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
      )
      .join(' / ') || '0'
  let cards: { label: string; value: number | string }[]
  const reportCount = await Report.countDocuments({
    claim: { $in: claimIds },
    state: 'approved',
  })
  if (actor.role === 'admin')
    cards = [
      { label: 'Total claims', value: total },
      { label: 'Pending claims', value: sum(STATUS[0], STATUS[1]) },
      { label: 'Active surveys', value: sum(STATUS[2], STATUS[3], STATUS[6]) },
      { label: 'Reports awaiting review', value: sum(STATUS[4], STATUS[5]) },
      { label: 'Completed claims', value: counts[STATUS[10]] },
      { label: 'Total invoices', value: invoiceRows.length },
      { label: 'Outstanding payments', value: money(outstanding) },
      { label: 'Invoiced revenue', value: money(revenue) },
    ]
  else if (actor.role === 'secretary')
    cards = [
      { label: 'New requests', value: counts[STATUS[0]] },
      {
        label: 'Registered claims',
        value: await Claim.countDocuments({ reference: { $exists: true } }),
      },
      { label: 'Unassigned claims', value: counts[STATUS[1]] },
      {
        label: 'Assigned claims',
        value: await Claim.countDocuments({
          surveyor: { $exists: true },
          status: { $nin: [STATUS[10], STATUS[11]] },
        }),
      },
      {
        label: 'Available surveyors',
        value: await User.countDocuments({
          role: 'surveyor',
          active: true,
          available: true,
          verifiedAt: { $exists: true },
        }),
      },
    ]
  else if (actor.role === 'surveyor')
    cards = [
      { label: 'Assigned claims', value: total },
      { label: 'Surveys in progress', value: counts[STATUS[3]] },
      {
        label: 'Draft findings',
        value: await SurveyFindings.countDocuments({
          claim: { $in: claimIds },
          state: 'draft',
        }),
      },
      { label: 'Submitted findings', value: counts[STATUS[4]] },
      { label: 'Corrections required', value: counts[STATUS[6]] },
      {
        label: 'Completed surveys',
        value: sum(STATUS[7], STATUS[8], STATUS[9], STATUS[10]),
      },
    ]
  else
    cards = [
      { label: 'Survey requests', value: total },
      { label: 'Active requests', value: active },
      {
        label: 'Completed surveys',
        value: sum(STATUS[7], STATUS[8], STATUS[9], STATUS[10]),
      },
      { label: 'Available reports', value: reportCount },
      { label: 'Invoices', value: invoiceRows.length },
      { label: 'Outstanding payments', value: money(outstanding) },
    ]
  const activities = await ActivityLog.find(
    actor.role === 'admin'
      ? {}
      : {
          claim: { $in: claimIds },
          visibility: actor.role === 'client' ? 'all' : { $ne: 'admin' },
        },
  )
    .sort({ createdAt: -1 })
    .limit(12)
    .populate('actor', 'name')
    .lean()
  return {
    cards,
    counts,
    activities,
    ...(actor.role === 'admin'
      ? {
          revenue,
          outstanding,
          monthlyRevenue: [...monthly.values()].sort((a, b) =>
            b.month.localeCompare(a.month),
          ),
        }
      : {}),
  }
}
export async function listUsers(actor: Actor, query: URLSearchParams) {
  allow(actor, 'admin', 'secretary')
  const role = query.get('role')
  const filter: Record<string, unknown> =
    actor.role === 'secretary' ? { role: { $in: ['client', 'surveyor'] } } : {}
  if (role && (actor.role === 'admin' || ['client', 'surveyor'].includes(role)))
    filter.role = role
  if (query.get('available') === 'true')
    Object.assign(filter, {
      role: 'surveyor',
      active: true,
      available: true,
      verifiedAt: { $exists: true },
    })
  const users = await User.find(filter)
    .select('name email phone role active verifiedAt available createdAt')
    .sort({ name: 1 })
    .lean()
  const profiles = await ClientProfile.find({
    user: { $in: users.map((u) => u._id) },
  }).lean()
  return {
    users: users.map((u) => ({
      ...u,
      profile: profiles.find((p) => String(p.user) === String(u._id)),
    })),
  }
}
export async function createStaff(actor: Actor, data: unknown) {
  allow(actor, 'admin')
  const input = z
    .object({
      name: required(),
      email,
      phone: string(50).default(''),
      role: z.enum(['secretary', 'surveyor']),
    })
    .parse(data)
  const passwordHash = await bcrypt.hash(
    randomBytes(32).toString('base64url'),
    12,
  )
  const user = await mongoose.connection.transaction(async (session) => {
    const [user] = await User.create([{ ...input, passwordHash }], { session })
    await log(
      actor,
      'Staff account created',
      null,
      session,
      input.role + ' — ' + input.email,
      'admin',
    )
    return user
  })
  try {
    await issueAuthEmail(user, 'invite')
    return { message: 'Staff invitation sent.' }
  } catch {
    return {
      message:
        'Staff account created. Email delivery failed. Use Resend invitation to try again.',
    }
  }
}
export async function updateUser(actor: Actor, userId: string, data: unknown) {
  allow(actor, 'admin', 'secretary')
  const input = z
    .object({
      name: required().optional(),
      phone: string(50).optional(),
      active: z.boolean().optional(),
      available: z.boolean().optional(),
      company: string().optional(),
      address: string(500).optional(),
      resend: z.boolean().optional(),
    })
    .parse(data)
  const user = await User.findById(id(userId))
  invariant(user, 404, 'User not found.')
  invariant(
    user.role !== 'admin' && (actor.role === 'admin' || user.role === 'client'),
    403,
    'You cannot manage this account.',
  )
  if (input.resend) {
    allow(actor, 'admin')
    invariant(
      !user.verifiedAt && user.active,
      409,
      'Account already verified or inactive.',
    )
    await issueAuthEmail(user, user.role === 'client' ? 'verify' : 'invite')
    return { message: 'Email sent.' }
  }
  await mongoose.connection.transaction(async (session) => {
    if (input.active !== undefined || input.available !== undefined)
      allow(actor, 'admin')
    const changes = {
      name: input.name,
      phone: input.phone,
      active: input.active,
      available: input.available,
    }
    for (const [key, value] of Object.entries(changes))
      if (value !== undefined) user.set(key, value)
    if (input.active === false)
      await Session.deleteMany({ user: user._id }, { session })
    await user.save({ session })
    if (user.role === 'client') {
      const profile = await ClientProfile.findOne({ user: user._id }).session(
        session,
      )
      if (profile) {
        if (input.company !== undefined) profile.company = input.company
        if (input.address !== undefined) profile.address = input.address
        await profile.save({ session })
      }
    }
    await log(actor, 'Account updated', null, session, user.email, 'admin')
  })
  return { message: 'Account updated.' }
}
export async function updateSettings(actor: Actor, data: unknown) {
  allow(actor, 'admin')
  const input = settingsSchema.parse(data)
  await mongoose.connection.transaction(async (session) => {
    await ApplicationSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: input },
      { upsert: true, session, runValidators: true },
    )
    await log(actor, 'Application settings updated', null, session, '', 'admin')
  })
  return settings()
}
export async function notifications(actor: Actor) {
  const [items, unread] = await Promise.all([
    Notification.find({ user: actor._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    Notification.countDocuments({
      user: actor._id,
      readAt: { $exists: false },
    }),
  ])
  return { items, unread }
}
export async function markNotifications(actor: Actor, notificationId?: string) {
  await Notification.updateMany(
    {
      user: actor._id,
      readAt: { $exists: false },
      ...(notificationId ? { _id: id(notificationId) } : {}),
    },
    { $set: { readAt: new Date() } },
  )
  return notifications(actor)
}
export async function listDocuments(actor: Actor) {
  const claims = await Claim.find(claimScope(actor))
    .populate('request', 'registration')
    .select('reference request')
    .lean()
  const ids = claims.map((c) => c._id)
  const [reports, invoices] = await Promise.all([
    Report.find({ claim: { $in: ids }, state: 'approved' })
      .select('claim title')
      .lean(),
    Invoice.find({ claim: { $in: ids }, state: 'final' })
      .select('claim number paymentStatus total currency')
      .lean(),
  ])
  return {
    documents: claims.flatMap((claim) => {
      const report = reports.find((r) => String(r.claim) === String(claim._id)),
        invoice = invoices.find((i) => String(i.claim) === String(claim._id))
      if (!report && !invoice) return []
      return [
        {
          claim: claim._id,
          reference: claim.reference,
          registration: claim.request?.registration,
          report: report?.title,
          invoice: invoice?.number,
          paymentStatus: invoice?.paymentStatus,
          total: invoice?.total,
          currency: invoice?.currency,
        },
      ]
    }),
  }
}
