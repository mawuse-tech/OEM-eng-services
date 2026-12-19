import mongoose, { Schema, type Model, type SchemaDefinition } from 'mongoose'
import { ROLES, STATUS, DEFAULT_SETTINGS } from '@/lib/domain'
const ref = (model: string, required = true) => ({
  type: Schema.Types.ObjectId,
  ref: model,
  required,
})
const text = (required = false) => ({
  type: String,
  trim: true,
  required,
  default: required ? undefined : '',
})
function model(
  name: string,
  fields: SchemaDefinition,
  indexes: [Record<string, 1 | -1>, Record<string, unknown>?][] = [],
) {
  const schema = new Schema(fields, { timestamps: true })
  indexes.forEach(([keys, options]) => schema.index(keys, options))
  return (mongoose.models[name] || mongoose.model(name, schema)) as Model<any>
}
export const User = model(
  'User',
  {
    name: text(true),
    email: { ...text(true), lowercase: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    verifiedAt: Date,
    active: { type: Boolean, default: true },
    phone: text(),
    available: { type: Boolean, default: true },
  },
  [[{ role: 1, active: 1 }]],
)
export const ClientProfile = model('ClientProfile', {
  user: { ...ref('User'), unique: true },
  type: { type: String, enum: ['insurance', 'public'], required: true },
  company: text(),
  address: text(),
})
export const Session = model(
  'Session',
  {
    user: ref('User'),
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }], [{ user: 1 }]],
)
export const AuthToken = model(
  'AuthToken',
  {
    user: ref('User'),
    tokenHash: { type: String, required: true, unique: true },
    purpose: {
      type: String,
      enum: ['verify', 'reset', 'invite'],
      required: true,
    },
    expiresAt: { type: Date, required: true },
  },
  [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }], [{ user: 1, purpose: 1 }]],
)
export const RateLimit = model(
  'RateLimit',
  {
    key: { type: String, unique: true, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
)
export const SurveyRequest = model(
  'SurveyRequest',
  {
    client: ref('User'),
    category: text(true),
    registration: text(true),
    incidentDate: Date,
    location: text(true),
    externalReference: text(),
    description: text(true),
  },
  [[{ client: 1, createdAt: -1 }]],
)
export const Claim = model(
  'Claim',
  {
    request: { ...ref('SurveyRequest'), unique: true },
    client: ref('User'),
    reference: { type: String },
    surveyor: ref('User', false),
    status: { type: String, enum: STATUS, required: true, default: STATUS[0] },
    revisionNote: text(),
    registeredAt: Date,
    completedAt: Date,
  },
  [
    [{ reference: 1 }, { unique: true, sparse: true }],
    [{ client: 1, updatedAt: -1 }],
    [{ surveyor: 1, status: 1 }],
    [{ status: 1, updatedAt: -1 }],
  ],
)
export const SurveyAssignment = model(
  'SurveyAssignment',
  {
    claim: ref('Claim'),
    surveyor: ref('User'),
    assignedBy: ref('User'),
    endedAt: Date,
  },
  [[{ claim: 1, createdAt: -1 }]],
)
const sections = {
  findings: text(),
  observations: text(),
  assessment: text(),
  recommendations: text(),
}
export const SurveyFindings = model('SurveyFindings', {
  claim: { ...ref('Claim'), unique: true },
  surveyor: ref('User'),
  ...sections,
  state: {
    type: String,
    enum: ['draft', 'submitted', 'revision'],
    default: 'draft',
  },
  submittedAt: Date,
})
export const Report = model('Report', {
  claim: { ...ref('Claim'), unique: true },
  title: text(true),
  introduction: text(),
  footer: text(),
  ...sections,
  state: { type: String, enum: ['draft', 'approved'], default: 'draft' },
  version: { type: Number, default: 0 },
  approvedBy: ref('User', false),
  approvedAt: Date,
  snapshot: Schema.Types.Mixed,
})
export const ReportRevision = model(
  'ReportRevision',
  {
    claim: ref('Claim'),
    report: ref('Report'),
    version: { type: Number, required: true },
    actor: ref('User'),
    action: text(true),
    note: text(),
    content: { type: Schema.Types.Mixed, required: true },
  },
  [[{ report: 1, version: 1 }, { unique: true }]],
)
export const Invoice = model('Invoice', {
  claim: { ...ref('Claim'), unique: true },
  number: { type: String, required: true, unique: true },
  items: [
    {
      _id: false,
      description: text(true),
      quantity: { type: Number, min: 0.01, required: true },
      unitPrice: { type: Number, min: 0, required: true },
    },
  ],
  currency: text(true),
  taxRate: { type: Number, min: 0, max: 100 },
  subtotal: Number,
  tax: Number,
  total: Number,
  paymentDetails: text(),
  date: Date,
  dueDate: Date,
  state: { type: String, enum: ['draft', 'final'], default: 'draft' },
  paymentStatus: {
    type: String,
    enum: ['Unpaid', 'Partially paid', 'Paid'],
    default: 'Unpaid',
  },
  paidAmount: { type: Number, min: 0, default: 0 },
  snapshot: Schema.Types.Mixed,
  finalizedAt: Date,
  sentAt: Date,
})
export const Attachment = model(
  'Attachment',
  {
    claim: ref('Claim'),
    uploadedBy: ref('User'),
    kind: { type: String, enum: ['request', 'findings'], required: true },
    filename: text(true),
    mime: text(true),
    size: Number,
    data: { type: Buffer, required: true, select: false },
  },
  [[{ claim: 1, createdAt: -1 }]],
)
export const Notification = model(
  'Notification',
  {
    user: ref('User'),
    claim: ref('Claim', false),
    title: text(true),
    message: text(true),
    readAt: Date,
    emailStatus: {
      type: String,
      enum: ['pending', 'sending', 'sent', 'failed'],
      default: 'pending',
    },
    emailError: text(),
    emailedAt: Date,
    attempts: { type: Number, default: 0 },
    lockedUntil: Date,
  },
  [
    [{ user: 1, readAt: 1, createdAt: -1 }],
    [{ emailStatus: 1, lockedUntil: 1 }],
  ],
)
export const ActivityLog = model(
  'ActivityLog',
  {
    actor: ref('User', false),
    claim: ref('Claim', false),
    action: text(true),
    detail: text(),
    status: text(),
    visibility: {
      type: String,
      enum: ['all', 'staff', 'admin'],
      default: 'all',
    },
  },
  [[{ claim: 1, createdAt: -1 }], [{ createdAt: -1 }]],
)
export const ApplicationSettings = model('ApplicationSettings', {
  key: { type: String, unique: true, default: 'global' },
  ...Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS)
      .filter(([key]) => key !== 'servicePrices')
      .map(([key, value]) => [
        key,
        {
          type: Array.isArray(value)
            ? [String]
            : typeof value === 'number'
              ? Number
              : String,
          default: value,
        },
      ]),
  ),
  servicePrices: [
    {
      _id: false,
      description: text(true),
      unitPrice: { type: Number, min: 0, required: true },
    },
  ],
})
export const Counter = model('Counter', {
  key: { type: String, unique: true },
  value: { type: Number, default: 0 },
})
export const Delivery = model(
  'Delivery',
  {
    claim: ref('Claim'),
    actor: ref('User'),
    recipient: text(true),
    status: {
      type: String,
      enum: ['sending', 'sent', 'failed'],
      required: true,
    },
    sentAt: Date,
    error: text(),
    messageId: text(),
  },
  [[{ claim: 1, createdAt: -1 }]],
)
export const models = [
  User,
  ClientProfile,
  Session,
  AuthToken,
  RateLimit,
  SurveyRequest,
  Claim,
  SurveyAssignment,
  SurveyFindings,
  Report,
  ReportRevision,
  Invoice,
  Attachment,
  Notification,
  ActivityLog,
  ApplicationSettings,
  Counter,
  Delivery,
]
