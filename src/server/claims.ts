import mongoose, { type ClientSession } from 'mongoose'
import { z } from 'zod'
import {
  ACTIONS,
  canModifyAttachment,
  canTransition,
  DEFAULT_SETTINGS,
  FINDING_FIELDS,
  STATUS,
  calculateInvoice,
  type Action,
} from '@/lib/domain'
import { allow, type Actor } from './auth'
import {
  ActivityLog,
  ApplicationSettings,
  Attachment,
  Claim,
  ClientProfile,
  Counter,
  Delivery,
  Invoice,
  Notification,
  Report,
  ReportRevision,
  SurveyAssignment,
  SurveyFindings,
  SurveyRequest,
  User,
} from './models'
import { id, invariant, required, HttpError } from './http'
import {
  findingsSchema,
  invoiceSchema,
  reportSchema,
  requestSchema,
} from './validation'
import { invoicePDF, reportPDF, type DocumentContext } from './documents'
import { sendMail } from './mail'
import type { FileData } from './file-data'

export function claimScope(actor: Actor) {
  return actor.role === 'client'
    ? { client: actor._id }
    : actor.role === 'surveyor'
      ? { surveyor: actor._id }
      : {}
}
export async function getClaim(
  actor: Actor,
  claimId: string,
  session?: ClientSession,
) {
  const claim = await Claim.findOne({
    _id: id(claimId),
    ...claimScope(actor),
  }).session(session || null)
  invariant(claim, 404, 'Claim not found.')
  return claim
}
export async function settings(session?: ClientSession) {
  const current = await ApplicationSettings.findOne({ key: 'global' })
    .session(session || null)
    .lean()
  return { ...DEFAULT_SETTINGS, ...current } as typeof DEFAULT_SETTINGS
}
export async function log(
  actor: Actor,
  action: string,
  claim: any,
  session?: ClientSession,
  detail = '',
  visibility = 'all',
) {
  await ActivityLog.create(
    [
      {
        actor: actor._id,
        claim: claim?._id,
        action,
        detail,
        status: claim?.status,
        visibility,
      },
    ],
    { session },
  )
}
async function notify(
  claim: any,
  title: string,
  message: string,
  session: ClientSession,
  roles: string[] = [],
  includeClient = true,
  includeSurveyor = false,
) {
  const staff = roles.length
    ? await User.find({
        role: { $in: roles },
        active: true,
        verifiedAt: { $exists: true },
      })
        .select('_id')
        .session(session)
    : []
  const users = new Set(staff.map((user) => String(user._id)))
  if (includeClient) users.add(String(claim.client))
  if (includeSurveyor && claim.surveyor) users.add(String(claim.surveyor))
  if (users.size)
    await Notification.insertMany(
      [...users].map((user) => ({ user, claim: claim._id, title, message })),
      { session },
    )
}
async function reference(kind: string, prefix: string, session: ClientSession) {
  const year = new Date().getFullYear()
  const key = kind + ':' + year
  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { value: 1 } },
    { upsert: true, new: true, session },
  )
  return prefix + '-' + year + '-' + String(counter.value).padStart(6, '0')
}
export async function createClaim(
  actor: Actor,
  data: unknown,
  files: FileData[] = [],
) {
  allow(actor, 'client')
  const input = requestSchema.parse(data)
  return mongoose.connection.transaction(async (session) => {
    invariant(
      (await settings(session)).categories.includes(input.category),
      400,
      'Select an available survey category.',
    )
    const [request] = await SurveyRequest.create(
      [{ ...input, client: actor._id }],
      { session },
    )
    const [claim] = await Claim.create(
      [{ request: request._id, client: actor._id, status: STATUS[0] }],
      { session },
    )
    if (files.length) {
      await Attachment.insertMany(
        files.map((file) => ({
          ...file,
          claim: claim._id,
          uploadedBy: actor._id,
          kind: 'request',
        })),
        { session },
      )
    }
    await log(
      actor,
      'Survey request submitted',
      claim,
      session,
      files.length
        ? 'Supporting files: ' + files.map((f) => f.filename).join(', ')
        : '',
    )
    await notify(
      claim,
      'New survey request',
      'A survey request has been submitted.',
      session,
      ['secretary', 'admin'],
    )
    return claim
  })
}
async function context(
  claim: any,
  session?: ClientSession,
): Promise<DocumentContext> {
  const company = await settings(session)
  const client = await User.findById(claim.client).session(session || null)
  const profile = await ClientProfile.findOne({ user: claim.client }).session(
    session || null,
  )
  const request = await SurveyRequest.findById(claim.request).session(
    session || null,
  )
  invariant(client && request, 409, 'Claim information is incomplete.')
  return {
    company,
    client: {
      name: client.name,
      email: client.email,
      phone: client.phone,
      company: profile?.company,
      address: profile?.address,
    },
    reference: claim.reference || 'Pending registration',
    registration: request.registration,
    category: request.category,
  }
}
function reportContent(report: any) {
  return {
    title: report.title,
    introduction: report.introduction,
    footer: report.footer,
    ...Object.fromEntries(FINDING_FIELDS.map((key) => [key, report[key]])),
  }
}
async function revision(
  report: any,
  actor: Actor,
  action: string,
  session: ClientSession,
  note = '',
) {
  report.version += 1
  await report.save({ session })
  await ReportRevision.create(
    [
      {
        claim: report.claim,
        report: report._id,
        version: report.version,
        actor: actor._id,
        action,
        note,
        content: reportContent(report),
      },
    ],
    { session },
  )
}
export async function claimDetails(actor: Actor, claimId: string) {
  const claim = await getClaim(actor, claimId)
  const isClient = actor.role === 'client',
    isAdmin = actor.role === 'admin'
  const [
    request,
    client,
    profile,
    surveyor,
    attachments,
    activity,
    findings,
    report,
    invoice,
    revisions,
    deliveries,
    assignments,
  ] = await Promise.all([
    SurveyRequest.findById(claim.request).lean(),
    User.findById(claim.client).select('name email phone').lean(),
    ClientProfile.findOne({ user: claim.client }).lean(),
    claim.surveyor
      ? User.findById(claim.surveyor).select('name email').lean()
      : null,
    Attachment.find({
      claim: claim._id,
      ...(isClient ? { kind: 'request' } : {}),
    })
      .sort({ createdAt: -1 })
      .lean(),
    ActivityLog.find({
      claim: claim._id,
      ...(isClient
        ? { visibility: 'all' }
        : isAdmin
          ? {}
          : { visibility: { $ne: 'admin' } }),
    })
      .sort({ createdAt: -1 })
      .populate('actor', 'name role')
      .lean(),
    isClient ? null : SurveyFindings.findOne({ claim: claim._id }).lean(),
    Report.findOne({
      claim: claim._id,
      ...(isAdmin ? {} : { state: 'approved' }),
    })
      .select('-snapshot')
      .lean(),
    Invoice.findOne({
      claim: claim._id,
      ...(isAdmin ? {} : { state: 'final' }),
    })
      .select('-snapshot')
      .lean(),
    isAdmin
      ? ReportRevision.find({ claim: claim._id })
          .sort({ version: -1 })
          .populate('actor', 'name')
          .lean()
      : [],
    isAdmin
      ? Delivery.find({ claim: claim._id }).sort({ createdAt: -1 }).lean()
      : [],
    isClient
      ? []
      : SurveyAssignment.find({ claim: claim._id })
          .populate('surveyor assignedBy', 'name')
          .sort({ createdAt: -1 })
          .lean(),
  ])
  if (isClient) {
    claim.revisionNote = undefined
  }
  return {
    claim,
    request,
    client,
    profile,
    surveyor,
    attachments: attachments.map((attachment) => ({
      ...attachment,
      canEdit: canModifyAttachment(
        actor.role,
        claim.status,
        attachment.kind,
        String(attachment.uploadedBy) === String(actor._id),
      ),
    })),
    activity,
    findings,
    report,
    invoice,
    revisions,
    deliveries,
    assignments,
  }
}
export async function listClaims(actor: Actor, query: URLSearchParams) {
  const page = Math.max(1, Math.min(10000, Number(query.get('page')) || 1))
  const search = (query.get('search') || '').trim().slice(0, 100)
  const filter: Record<string, unknown> = claimScope(actor)
  const status = query.get('status')
  if (status && STATUS.includes(status as (typeof STATUS)[number]))
    filter.status = status
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    const requests = await SurveyRequest.find({
      $or: [
        { registration: regex },
        { category: regex },
        { location: regex },
        { externalReference: regex },
      ],
    }).select('_id')
    filter.$or = [
      { reference: regex },
      { request: { $in: requests.map((r) => r._id) } },
    ]
  }
  const [claims, total] = await Promise.all([
    Claim.find(filter)
      .populate('request', 'category registration location')
      .populate('client', 'name')
      .populate('surveyor', 'name')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * 15)
      .limit(15)
      .lean(),
    Claim.countDocuments(filter),
  ])
  return { claims, total, page, pageSize: 15 }
}
const draftStates = [STATUS[3], STATUS[6]]
export async function mutateClaim(
  actor: Actor,
  claimId: string,
  action: string,
  data: unknown,
) {
  if (action === 'deliver') return deliver(actor, claimId)
  return mongoose.connection.transaction(async (session) => {
    const claim = await getClaim(actor, claimId, session)
    // Serialize all changes to a claim, including changes to its related records.
    claim.updatedAt = new Date()
    claim.markModified('updatedAt')
    await claim.save({ session })
    if (action === 'edit-request') {
      allow(actor, 'admin', 'secretary')
      invariant(
        ![STATUS[7], STATUS[8], STATUS[9], STATUS[10], STATUS[11]].includes(
          claim.status,
        ),
        409,
        'Claim details are locked.',
      )
      const input = requestSchema.parse(data)
      invariant(
        (await settings(session)).categories.includes(input.category),
        400,
        'Invalid category.',
      )
      await SurveyRequest.updateOne(
        { _id: claim.request },
        { $set: input },
        { session, runValidators: true },
      )
      await log(actor, 'Claim information updated', claim, session)
      return claim
    }
    if (action === 'save-findings') {
      allow(actor, 'surveyor', 'admin')
      invariant(
        draftStates.includes(claim.status),
        409,
        'Findings cannot be edited at this stage.',
      )
      const input = findingsSchema.parse(data)
      await SurveyFindings.findOneAndUpdate(
        { claim: claim._id },
        { $set: { ...input, surveyor: claim.surveyor, state: 'draft' } },
        { upsert: true, session, runValidators: true },
      )
      await log(actor, 'Findings draft saved', claim, session, '', 'staff')
      return claim
    }
    if (action === 'save-report') {
      allow(actor, 'admin')
      invariant(claim.status === STATUS[5], 409, 'Report must be under review.')
      const report = await Report.findOne({ claim: claim._id }).session(session)
      invariant(report, 409, 'Open the findings for review first.')
      report.set(reportSchema.parse(data))
      await revision(report, actor, 'Edited', session)
      await log(actor, 'Report draft edited', claim, session, '', 'admin')
      return claim
    }
    if (action === 'save-invoice') {
      allow(actor, 'admin')
      invariant(
        claim.status === STATUS[7],
        409,
        'Report must be approved before editing an invoice.',
      )
      const input = invoiceSchema.parse(data)
      const existing = await Invoice.findOne({ claim: claim._id }).session(
        session,
      )
      const number =
        existing?.number ||
        (await reference(
          'invoice',
          (await settings(session)).invoicePrefix,
          session,
        ))
      await Invoice.findOneAndUpdate(
        { claim: claim._id },
        {
          $set: {
            ...input,
            ...calculateInvoice(input.items, input.taxRate),
            number,
          },
        },
        { upsert: true, session, runValidators: true },
      )
      await log(actor, 'Invoice draft saved', claim, session, '', 'admin')
      return claim
    }
    if (action === 'payment') {
      allow(actor, 'admin')
      const { paymentStatus, paidAmount } = z
        .object({
          paymentStatus: z.enum(['Unpaid', 'Partially paid', 'Paid']),
          paidAmount: z.number().min(0).optional(),
        })
        .parse(data)
      const invoice = await Invoice.findOne({
        claim: claim._id,
        state: 'final',
      }).session(session)
      invariant(invoice, 409, 'No finalized invoice.')
      const paid =
        paymentStatus === 'Paid'
          ? invoice.total
          : paymentStatus === 'Unpaid'
            ? 0
            : Math.round((paidAmount ?? 0) * 100) / 100
      invariant(
        paymentStatus !== 'Partially paid' ||
          (paid > 0 && paid < invoice.total),
        400,
        'Enter a partial payment amount between zero and the invoice total.',
      )
      invoice.paymentStatus = paymentStatus
      invoice.paidAmount = paid
      await invoice.save({ session })
      await log(
        actor,
        'Payment status updated',
        claim,
        session,
        paymentStatus + ' — ' + invoice.currency + ' ' + paid.toFixed(2),
      )
      return claim
    }
    invariant(Object.hasOwn(ACTIONS, action), 400, 'Unknown claim action.')
    const rule = ACTIONS[action as Action]
    allow(actor, ...rule.roles)
    invariant(
      canTransition(actor.role, claim.status, action as Action),
      409,
      'This action is unavailable at the current claim stage.',
    )
    if (action === 'register') {
      claim.reference = await reference(
        'claim',
        (await settings(session)).claimPrefix,
        session,
      )
      claim.registeredAt = new Date()
    }
    if (action === 'assign') {
      const { surveyor } = z.object({ surveyor: required() }).parse(data)
      const user = await User.findOne({
        _id: id(surveyor),
        role: 'surveyor',
        active: true,
        available: true,
        verifiedAt: { $exists: true },
      }).session(session)
      invariant(user, 400, 'Select an available surveyor.')
      await SurveyAssignment.updateMany(
        { claim: claim._id, endedAt: { $exists: false } },
        { $set: { endedAt: new Date() } },
        { session },
      )
      await SurveyAssignment.create(
        [{ claim: claim._id, surveyor: user._id, assignedBy: actor._id }],
        { session },
      )
      claim.surveyor = user._id
    }
    if (action === 'submit') {
      const input = findingsSchema.parse(data)
      invariant(
        FINDING_FIELDS.every((key) => input[key].length > 0),
        400,
        'Complete all findings sections before submission.',
      )
      await SurveyFindings.findOneAndUpdate(
        { claim: claim._id },
        {
          $set: {
            ...input,
            surveyor: claim.surveyor,
            state: 'submitted',
            submittedAt: new Date(),
          },
        },
        { upsert: true, session, runValidators: true },
      )
    }
    if (action === 'review') {
      const findings = await SurveyFindings.findOne({
        claim: claim._id,
        state: 'submitted',
      }).session(session)
      invariant(findings, 409, 'No submitted findings are available.')
      const cfg = await settings(session)
      const report = await Report.findOneAndUpdate(
        { claim: claim._id },
        {
          $set: {
            title: cfg.reportTitle,
            introduction: cfg.reportIntroduction,
            footer: cfg.reportFooter,
            ...Object.fromEntries(
              FINDING_FIELDS.map((key) => [key, findings[key]]),
            ),
          },
        },
        { upsert: true, new: true, session, runValidators: true },
      )
      await revision(report, actor, 'Review started', session)
    }
    if (action === 'revise') {
      const { note } = z.object({ note: required(5000) }).parse(data)
      claim.revisionNote = note
      const report = await Report.findOne({ claim: claim._id }).session(session)
      invariant(report, 409, 'No report draft.')
      await revision(report, actor, 'Revision requested', session, note)
      await SurveyFindings.updateOne(
        { claim: claim._id },
        { $set: { state: 'revision' } },
        { session },
      )
    }
    if (action === 'approve') {
      const report = await Report.findOne({
        claim: claim._id,
        state: 'draft',
      }).session(session)
      invariant(
        report && FINDING_FIELDS.every((key) => report[key]?.trim()),
        409,
        'Complete the report before approval.',
      )
      report.state = 'approved'
      report.approvedAt = new Date()
      report.approvedBy = actor._id
      report.snapshot = await context(claim, session)
      await revision(report, actor, 'Approved', session)
    }
    if (action === 'invoice') {
      const invoice = await Invoice.findOne({
        claim: claim._id,
        state: 'draft',
      }).session(session)
      invariant(invoice, 409, 'Save an invoice draft first.')
      invoice.state = 'final'
      invoice.finalizedAt = new Date()
      invoice.snapshot = await context(claim, session)
      await invoice.save({ session })
    }
    if (action === 'cancel') {
      const { note } = z.object({ note: required(5000) }).parse(data)
      await log(actor, 'Cancellation reason', claim, session, note)
    }
    if (action === 'complete') claim.completedAt = new Date()
    if (['complete', 'cancel'].includes(action))
      await SurveyAssignment.updateMany(
        { claim: claim._id, endedAt: { $exists: false } },
        { $set: { endedAt: new Date() } },
        { session },
      )
    claim.status = rule.to
    await claim.save({ session })
    await log(actor, rule.to, claim, session)
    await notify(
      claim,
      rule.to,
      'Claim ' + (claim.reference || 'request') + ' — ' + rule.to + '.',
      session,
      action === 'submit'
        ? ['admin']
        : [
              'register',
              'assign',
              'start',
              'revise',
              'approve',
              'invoice',
              'complete',
              'cancel',
            ].includes(action)
          ? ['secretary', 'admin']
          : [],
      true,
      ['assign', 'revise', 'approve', 'cancel', 'complete'].includes(action),
    )
    return claim
  })
}
export async function documentPDF(actor: Actor, claimId: string, kind: string) {
  const claim = await getClaim(actor, claimId)
  invariant(kind === 'report' || kind === 'invoice', 404, 'Document not found.')
  const document =
    kind === 'report'
      ? await Report.findOne({ claim: claim._id })
      : await Invoice.findOne({ claim: claim._id })
  invariant(
    document &&
      (actor.role === 'admin' ||
        document.state === (kind === 'report' ? 'approved' : 'final')),
    404,
    'Document not available.',
  )
  const ctx = document.snapshot || (await context(claim))
  return {
    buffer:
      kind === 'report'
        ? await reportPDF(document, ctx)
        : await invoicePDF(document, ctx),
    filename:
      (kind === 'report' ? claim.reference + '-report' : document.number) +
      '.pdf',
  }
}
async function deliver(actor: Actor, claimId: string) {
  allow(actor, 'admin')
  const { claim, delivery, recipient } = await mongoose.connection.transaction(
    async (session) => {
      const claim = await getClaim(actor, claimId, session)
      invariant(
        canTransition(actor.role, claim.status, 'deliver'),
        409,
        'Finalize both documents before delivery.',
      )
      claim.updatedAt = new Date()
      claim.markModified('updatedAt')
      await claim.save({ session })
      const pending = await Delivery.findOne({
        claim: claim._id,
        status: 'sending',
        createdAt: { $gt: new Date(Date.now() - 5 * 60_000) },
      }).session(session)
      invariant(!pending, 409, 'A delivery is already in progress.')
      await Delivery.updateMany(
        { claim: claim._id, status: 'sending' },
        {
          $set: {
            status: 'failed',
            error: 'Previous delivery result could not be confirmed',
          },
        },
        { session },
      )
      const client = await User.findById(claim.client).session(session)
      invariant(client, 409, 'Client not found.')
      const [delivery] = await Delivery.create(
        [
          {
            claim: claim._id,
            actor: actor._id,
            recipient: client.email,
            status: 'sending',
          },
        ],
        { session },
      )
      return { claim, delivery, recipient: client.email }
    },
  )
  let messageId: string
  try {
    const [report, invoice] = await Promise.all([
      documentPDF(actor, claimId, 'report'),
      documentPDF(actor, claimId, 'invoice'),
    ])
    messageId = await sendMail(
      recipient,
      'OEM survey report and invoice — ' + claim.reference,
      'Your finalized survey report and invoice are attached. You can also access them in your OEM portal.',
      [report, invoice].map((doc) => ({
        filename: doc.filename,
        content: doc.buffer,
        contentType: 'application/pdf',
      })),
    )
  } catch {
    await Delivery.updateOne(
      { _id: delivery._id },
      { $set: { status: 'failed', error: 'Email could not be sent' } },
    )
    throw new HttpError(
      502,
      'Delivery failed. Both documents are available in the portal. You can retry email delivery.',
    )
  }
  return mongoose.connection.transaction(async (session) => {
    const current = await getClaim(actor, claimId, session)
    invariant(
      current.status === STATUS[8],
      409,
      'Claim status changed during delivery.',
    )
    current.status = STATUS[9]
    await current.save({ session })
    const now = new Date()
    await Delivery.updateOne(
      { _id: delivery._id },
      { $set: { status: 'sent', sentAt: now, messageId } },
      { session },
    )
    await Invoice.updateOne(
      { claim: current._id },
      { $set: { sentAt: now } },
      { session },
    )
    await log(actor, STATUS[9], current, session)
    await notify(
      current,
      STATUS[9],
      'Your finalized survey report and invoice were sent. View them in your portal.',
      session,
    )
    return current
  })
}
