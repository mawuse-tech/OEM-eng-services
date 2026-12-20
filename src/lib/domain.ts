export const ROLES = ['admin', 'secretary', 'surveyor', 'client'] as const
export type Role = (typeof ROLES)[number]
export const STATUS = [
  'Request Submitted',
  'Claim Registered',
  'Assigned to Surveyor',
  'Survey in Progress',
  'Findings Submitted',
  'Under Review',
  'Revision Required',
  'Report Approved',
  'Invoice Generated',
  'Report and Invoice Sent',
  'Completed',
  'Cancelled',
] as const
export type ClaimStatus = (typeof STATUS)[number]
export type AttachmentKind = 'request' | 'findings'
export function canUploadAttachment(
  role: Role,
  status: ClaimStatus,
  kind: AttachmentKind,
) {
  return kind === 'request'
    ? ['client', 'admin', 'secretary'].includes(role) &&
        STATUS.slice(0, 4).includes(status)
    : ['surveyor', 'admin'].includes(role) &&
        (status === STATUS[3] || status === STATUS[6])
}
export function canModifyAttachment(
  role: Role,
  status: ClaimStatus,
  kind: AttachmentKind,
  isUploader: boolean,
) {
  return (
    canUploadAttachment(role, status, kind) &&
    (isUploader || role === 'admin' || role === 'secretary')
  )
}
export const ACTIONS = {
  register: { from: [STATUS[0]], to: STATUS[1], roles: ['secretary', 'admin'] },
  assign: {
    from: [STATUS[1], STATUS[2], STATUS[3], STATUS[6]],
    to: STATUS[2],
    roles: ['secretary', 'admin'],
  },
  start: { from: [STATUS[2]], to: STATUS[3], roles: ['surveyor', 'admin'] },
  submit: {
    from: [STATUS[3], STATUS[6]],
    to: STATUS[4],
    roles: ['surveyor', 'admin'],
  },
  review: { from: [STATUS[4]], to: STATUS[5], roles: ['admin'] },
  revise: { from: [STATUS[5]], to: STATUS[6], roles: ['admin'] },
  approve: { from: [STATUS[5]], to: STATUS[7], roles: ['admin'] },
  invoice: { from: [STATUS[7]], to: STATUS[8], roles: ['admin'] },
  deliver: { from: [STATUS[8]], to: STATUS[9], roles: ['admin'] },
  complete: { from: [STATUS[9]], to: STATUS[10], roles: ['admin'] },
  cancel: {
    from: STATUS.slice(0, 8),
    to: STATUS[11],
    roles: ['admin', 'secretary'],
  },
} satisfies Record<
  string,
  { from: readonly ClaimStatus[]; to: ClaimStatus; roles: readonly Role[] }
>
export type Action = keyof typeof ACTIONS
export function canTransition(role: Role, status: ClaimStatus, action: Action) {
  if (
    action === 'cancel' &&
    role === 'secretary' &&
    !(STATUS.slice(0, 3) as readonly ClaimStatus[]).includes(status)
  )
    return false
  const rule = ACTIONS[action]
  return (
    !!rule &&
    (rule.roles as readonly Role[]).includes(role) &&
    (rule.from as readonly ClaimStatus[]).includes(status)
  )
}
export const FINDING_FIELDS = [
  'findings',
  'observations',
  'assessment',
  'recommendations',
] as const
export const DEFAULT_SETTINGS = {
  companyName: 'OEM Engineering Services',
  companyAddress: '',
  companyEmail: 'wisdomasem@oemengservices.biz',
  companyPhone: '+233242324469',
  currency: 'GHS',
  taxRate: 0,
  paymentDetails: '',
  paymentTermsDays: 0,
  claimPrefix: 'OEM',
  invoicePrefix: 'INV',
  categories: [
    'Motor vehicle accident inspection',
    'Vehicle damage assessment',
    'Motor claims support',
    'Technical inspection & documentation',
    'Photographic evidence',
    'Repair scope & cost assessment',
  ],
  reportTitle: 'Survey report',
  reportIntroduction: '',
  reportFooter: '',
  servicePrices: [] as { description: string; unitPrice: number }[],
}
export function calculateInvoice(
  items: { description: string; quantity: number; unitPrice: number }[],
  taxRate: number,
) {
  const subtotal = items.reduce(
    (sum, item) =>
      sum + Math.round(item.quantity * Math.round(item.unitPrice * 100)),
    0,
  )
  const tax = Math.round((subtotal * taxRate) / 100)
  return {
    subtotal: subtotal / 100,
    tax: tax / 100,
    total: (subtotal + tax) / 100,
  }
}
