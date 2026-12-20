import type { AttachmentKind, ClaimStatus, Role } from './domain'
export interface PortalUser {
  _id: string
  name: string
  email: string
  role: Role
  phone: string
  active?: boolean
  available?: boolean
  verifiedAt?: string
  profile?: { type: string; company: string; address: string }
}
export interface RequestData {
  category: string
  registration: string
  incidentDate: string
  location: string
  externalReference: string
  description: string
}
export interface ClaimRow {
  _id: string
  reference?: string
  status: ClaimStatus
  request: RequestData
  client?: PortalUser
  surveyor?: PortalUser
  updatedAt: string
  createdAt: string
  revisionNote?: string
}
export interface Activity {
  _id: string
  action: string
  detail: string
  status?: string
  createdAt: string
  actor?: { name: string }
}
export interface FindingData {
  findings: string
  observations: string
  assessment: string
  recommendations: string
}
export interface ReportData extends FindingData {
  title: string
  introduction: string
  footer: string
  state: string
  version: number
  approvedAt?: string
}
export interface InvoiceItem {
  description: string
  quantity: number
  unitPrice: number
}
export interface InvoiceData {
  number?: string
  items: InvoiceItem[]
  currency: string
  taxRate: number
  paymentDetails: string
  date: string
  dueDate: string
  paymentStatus?: string
  state?: string
  total?: number
  paidAmount?: number
}
export interface Detail {
  claim: ClaimRow
  request: RequestData
  client: PortalUser
  profile?: { type: string; company: string; address: string }
  surveyor?: PortalUser
  attachments: {
    _id: string
    filename: string
    size: number
    kind: AttachmentKind
    canEdit: boolean
  }[]
  activity: Activity[]
  findings?: FindingData & { state: string }
  report?: ReportData
  invoice?: InvoiceData
  revisions: {
    _id: string
    version: number
    action: string
    note: string
    createdAt: string
    actor?: { name: string }
    content: ReportData
  }[]
  deliveries: {
    _id: string
    recipient: string
    status: string
    createdAt: string
    sentAt?: string
    error?: string
  }[]
  assignments: {
    _id: string
    surveyor: { name: string }
    assignedBy: { name: string }
    createdAt: string
    endedAt?: string
  }[]
}
export interface Notice {
  _id: string
  claim?: string
  title: string
  message: string
  createdAt: string
  readAt?: string
  emailStatus: string
}
