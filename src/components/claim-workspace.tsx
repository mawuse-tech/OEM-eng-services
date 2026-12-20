'use client'
import { useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ClipboardList,
  FileText,
  Plus,
  X,
  Download,
  CalendarDays,
  MapPin,
  UserRound,
} from 'lucide-react'
import { api, dateOnly, displayDate } from '@/lib/api'
import { formatTitleCase } from '@/lib/formatters'
import {
  ACTIONS,
  canTransition,
  canUploadAttachment,
  calculateInvoice,
  DEFAULT_SETTINGS,
  FINDING_FIELDS,
  STATUS,
  type Action,
  type Role,
} from '@/lib/domain'
import type {
  Detail,
  FindingData,
  InvoiceData,
  PortalUser,
  ReportData,
  RequestData,
} from '@/lib/portal-types'
import {
  Badge,
  Button,
  Confirm,
  Dialog,
  DocumentPreview,
  Empty,
  ErrorState,
  Field,
  FileUpload,
  Panel,
  Select,
  Skeleton,
  Table,
  TextArea,
} from './portal-ui'
import { useRemote } from './use-remote'

export type Feedback = (message: string, error?: boolean) => void
const emptyRequest: RequestData = {
  category: '',
  registration: '',
  incidentDate: '',
  location: '',
  externalReference: '',
  description: '',
}
const emptyFindings: FindingData = {
  findings: '',
  observations: '',
  assessment: '',
  recommendations: '',
}
const fieldLabel: Record<keyof FindingData, string> = {
  findings: 'Survey findings',
  observations: 'Observations',
  assessment: 'Assessment',
  recommendations: 'Recommendations',
}
function RequestFields({
  initial = emptyRequest,
  categories,
  onSubmit,
  busy,
  label,
  children,
}: {
  children?: ReactNode
  initial?: RequestData
  categories: string[]
  onSubmit: (data: RequestData) => void
  busy: boolean
  label: string
}) {
  const [data, setData] = useState({
    ...initial,
    incidentDate: dateOnly(initial.incidentDate),
  })
  const change = (key: keyof RequestData, value: string) =>
    setData((d) => ({ ...d, [key]: value }))
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({ ...data, location: formatTitleCase(data.location) })
      }}
    >
      <Select
        label="Survey category"
        required
        value={data.category}
        onChange={(e) => change('category', e.target.value)}
      >
        <option value="">Select category</option>
        {[
          ...new Set([
            ...categories,
            ...(data.category ? [data.category] : []),
          ]),
        ].map((c) => (
          <option key={c} value={c}>
            {formatTitleCase(c)}
          </option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Vehicle registration"
          required
          value={data.registration}
          onChange={(e) => change('registration', e.target.value)}
        />
        <Field
          label="Incident date"
          type="date"
          required
          value={data.incidentDate}
          onChange={(e) => change('incidentDate', e.target.value)}
        />
        <Field
          label="Incident location"
          required
          value={data.location}
          onChange={(e) => change('location', e.target.value)}
          onBlur={(e) => change('location', formatTitleCase(e.target.value))}
        />
        <Field
          label="Insurer / external claim reference"
          value={data.externalReference}
          onChange={(e) => change('externalReference', e.target.value)}
        />
      </div>
      <TextArea
        label="Incident details and survey requirements"
        required
        value={data.description}
        onChange={(e) => change('description', e.target.value)}
        maxLength={10000}
      />
      {children}
      <Button busy={busy}>{label}</Button>
    </form>
  )
}
export function NewRequest({
  onCreated,
  feedback,
}: {
  onCreated: (id: string) => void
  feedback: Feedback
}) {
  const { data, error, loading, reload } = useRemote<{ categories: string[] }>(
    'settings',
  )
  const [busy, setBusy] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  async function submit(input: RequestData) {
    setBusy(true)
    try {
      const body = new FormData()
      body.append('request', JSON.stringify(input))
      files.forEach((file) => body.append('files', file))
      const result = await api<{ claim: { _id: string } }>(
        'claims',
        'POST',
        body,
      )
      feedback('Survey request submitted successfully.')
      onCreated(result.claim._id)
    } catch (error) {
      feedback((error as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel title="Survey request details">
      <p className="text-slate-500 text-sm mb-6">
        Provide details about the incident and the assessment required. Attach
        supporting photographs or documents if available.
      </p>
      {loading ? (
        <Skeleton />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : (
        <RequestFields
          categories={data?.categories || []}
          onSubmit={submit}
          busy={busy}
          label="Submit survey request"
        >
          <div className="space-y-2">
            <p className="p-label">Supporting documents (optional)</p>
            <label className="p-upload">
              <Plus size={20} />
              <span>Choose supporting files</span>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                multiple
                disabled={busy || files.length >= 5}
                onChange={(e) => {
                  const selected = Array.from(e.currentTarget.files || [])
                  e.currentTarget.value = ''
                  if (
                    files.length + selected.length > 5 ||
                    selected.some((f) => f.size > 8 * 1024 * 1024)
                  ) {
                    feedback('Choose up to five files of 8 MB each.', true)
                  } else setFiles((current) => [...current, ...selected])
                }}
              />
            </label>
            <small className="text-slate-500 font-normal">
              Up to five PDF, JPEG, PNG or WebP files. Add more from claim
              details.
            </small>
            {files.map((file, index) => (
              <div key={index} className="p-file p-attachment">
                <FileText size={20} />
                <div className="flex-1 min-w-0">
                  <b className="break-all">{file.name}</b>
                  <small>{(file.size / 1024).toFixed(1)} KB</small>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy}
                  aria-label={'Remove ' + file.name}
                  onClick={() =>
                    setFiles((current) => current.filter((_, i) => i !== index))
                  }
                >
                  <X size={16} /> Remove
                </Button>
              </div>
            ))}
          </div>
        </RequestFields>
      )}
    </Panel>
  )
}
function FindingsEditor({
  initial,
  submit,
  busy,
}: {
  initial?: FindingData
  submit: (action: string, data: FindingData) => void
  busy: boolean
}) {
  const [data, setData] = useState<FindingData>(
    initial
      ? (Object.fromEntries(
          FINDING_FIELDS.map((key) => [key, initial[key] || '']),
        ) as unknown as FindingData)
      : emptyFindings,
  )
  return (
    <div className="space-y-4">
      {FINDING_FIELDS.map((key) => (
        <TextArea
          key={key}
          label={fieldLabel[key]}
          value={data[key]}
          maxLength={20000}
          onChange={(e) => setData((d) => ({ ...d, [key]: e.target.value }))}
        />
      ))}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          busy={busy}
          onClick={() => submit('save-findings', data)}
        >
          Save draft
        </Button>
        <Button
          busy={busy}
          disabled={!FINDING_FIELDS.every((k) => data[k].trim())}
          onClick={() => submit('submit', data)}
        >
          Submit findings
        </Button>
      </div>
    </div>
  )
}
function ReportEditor({
  initial,
  save,
  busy,
}: {
  initial: ReportData
  save: (data: ReportData) => void
  busy: boolean
}) {
  const [data, setData] = useState(initial)
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        save(data)
      }}
    >
      <Field
        label="Report title"
        required
        value={data.title}
        onChange={(e) => setData((d) => ({ ...d, title: e.target.value }))}
      />
      <TextArea
        label="Introduction"
        value={data.introduction}
        onChange={(e) =>
          setData((d) => ({ ...d, introduction: e.target.value }))
        }
      />
      {FINDING_FIELDS.map((key) => (
        <TextArea
          key={key}
          label={fieldLabel[key]}
          value={data[key]}
          onChange={(e) => setData((d) => ({ ...d, [key]: e.target.value }))}
        />
      ))}
      <TextArea
        label="Additional notes / footer"
        value={data.footer}
        onChange={(e) => setData((d) => ({ ...d, footer: e.target.value }))}
      />
      <Button busy={busy}>Save report changes</Button>
    </form>
  )
}
function InvoiceEditor({
  initial,
  config,
  save,
  busy,
}: {
  initial?: InvoiceData
  config: typeof DEFAULT_SETTINGS
  save: (data: InvoiceData) => void
  busy: boolean
}) {
  const today = new Date(),
    due = new Date(today.getTime() + config.paymentTermsDays * 86400000)
  const [data, setData] = useState<InvoiceData>(
    initial
      ? {
          ...initial,
          date: dateOnly(initial.date),
          dueDate: dateOnly(initial.dueDate),
        }
      : {
          items: [{ description: '', quantity: 1, unitPrice: 0 }],
          currency: config.currency,
          taxRate: config.taxRate,
          paymentDetails: config.paymentDetails,
          date: dateOnly(today.toISOString()),
          dueDate: dateOnly(due.toISOString()),
        },
  )
  const totals = calculateInvoice(data.items, data.taxRate)
  const change = (key: keyof InvoiceData, value: string | number) =>
    setData((d) => ({ ...d, [key]: value }))
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        save(data)
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Invoice date"
          type="date"
          required
          value={data.date}
          onChange={(e) => change('date', e.target.value)}
        />
        <Field
          label="Due date"
          type="date"
          min={data.date}
          required
          value={data.dueDate}
          onChange={(e) => change('dueDate', e.target.value)}
        />
        <Field
          label="Currency"
          pattern="[A-Z]{3}"
          required
          value={data.currency}
          onChange={(e) => change('currency', e.target.value.toUpperCase())}
        />
        <Field
          label="Tax rate (%)"
          type="number"
          min="0"
          max="100"
          step=".01"
          required
          value={data.taxRate}
          onChange={(e) => change('taxRate', Number(e.target.value))}
        />
      </div>
      {config.servicePrices.length > 0 && (
        <Select
          label="Add a standard service charge"
          value=""
          onChange={(e) => {
            const item = config.servicePrices[Number(e.target.value)]
            if (item)
              setData((d) => ({
                ...d,
                items: [
                  ...d.items.filter((line) => line.description.trim()),
                  { ...item, quantity: 1 },
                ],
              }))
          }}
        >
          <option value="">Select a configured charge</option>
          {config.servicePrices.map((item, i) => (
            <option key={i} value={i}>
              {item.description} — {data.currency} {item.unitPrice}
            </option>
          ))}
        </Select>
      )}
      <div className="space-y-3">
        {data.items.map((item, i) => (
          <div key={i} className="p-invoice-item">
            <Field
              label="Service description"
              value={item.description}
              required
              onChange={(e) =>
                setData((d) => ({
                  ...d,
                  items: d.items.map((line, j) =>
                    i === j ? { ...line, description: e.target.value } : line,
                  ),
                }))
              }
            />
            <Field
              label="Quantity"
              type="number"
              min=".01"
              step=".01"
              required
              value={item.quantity}
              onChange={(e) =>
                setData((d) => ({
                  ...d,
                  items: d.items.map((line, j) =>
                    i === j
                      ? { ...line, quantity: Number(e.target.value) }
                      : line,
                  ),
                }))
              }
            />
            <Field
              label="Unit price"
              type="number"
              min="0"
              step=".01"
              required
              value={item.unitPrice}
              onChange={(e) =>
                setData((d) => ({
                  ...d,
                  items: d.items.map((line, j) =>
                    i === j
                      ? { ...line, unitPrice: Number(e.target.value) }
                      : line,
                  ),
                }))
              }
            />
            <Button
              type="button"
              variant="ghost"
              disabled={data.items.length === 1}
              aria-label="Remove line"
              onClick={() =>
                setData((d) => ({
                  ...d,
                  items: d.items.filter((_, j) => i !== j),
                }))
              }
            >
              <X size={18} />
            </Button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="secondary"
        onClick={() =>
          setData((d) => ({
            ...d,
            items: [...d.items, { description: '', quantity: 1, unitPrice: 0 }],
          }))
        }
      >
        <Plus size={16} /> Add item
      </Button>
      <div className="p-invoice-totals">
        <div>
          <span>Subtotal</span>
          <b>
            {data.currency} {totals.subtotal.toFixed(2)}
          </b>
        </div>
        <div>
          <span>Tax</span>
          <b>
            {data.currency} {totals.tax.toFixed(2)}
          </b>
        </div>
        <div>
          <strong>Total</strong>
          <strong>
            {data.currency} {totals.total.toFixed(2)}
          </strong>
        </div>
      </div>
      <TextArea
        label="Payment details"
        value={data.paymentDetails}
        onChange={(e) => change('paymentDetails', e.target.value)}
      />
      <Button busy={busy}>Save invoice draft</Button>
    </form>
  )
}
function ActivityTimeline({ activity }: { activity: Detail['activity'] }) {
  return (
    <div className="p-timeline">
      {activity.length ? (
        activity.map((a) => (
          <div key={a._id}>
            <i />
            <div>
              <b>{formatTitleCase(a.action)}</b>
              {a.detail && <p>{a.detail}</p>}
              <small>
                {formatTitleCase(a.actor?.name) || 'System'} ·{' '}
                {displayDate(a.createdAt)}
              </small>
            </div>
          </div>
        ))
      ) : (
        <Empty />
      )}
    </div>
  )
}
const labels: Partial<Record<Action, string>> = {
  register: 'Register claim',
  assign: 'Assign surveyor',
  start: 'Start survey',
  review: 'Open for review',
  revise: 'Request corrections',
  approve: 'Approve report',
  invoice: 'Finalize invoice',
  deliver: 'Send report & invoice',
  complete: 'Complete claim',
  cancel: 'Cancel claim',
}
function ClaimAttachment({
  file,
  busy,
  onRemove,
  onReplace,
}: {
  file: Detail['attachments'][number]
  busy: boolean
  onRemove: () => void
  onReplace: (replacement: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="p-file p-attachment">
      <a href={'/api/attachments/' + file._id} className="p-attachment-link">
        <FileText size={20} />
        <div className="flex-1 min-w-0">
          <b className="break-all">{file.filename}</b>
          <small>
            {formatTitleCase(file.kind)} · {(file.size / 1024).toFixed(1)} KB
          </small>
        </div>
        <Download size={18} />
      </a>
      {file.canEdit && (
        <div className="p-attachment-actions">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            aria-label={'Replace ' + file.filename}
            onClick={() => input.current?.click()}
          >
            Replace
          </Button>
          <input
            ref={input}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            hidden
            disabled={busy}
            onChange={(e) => {
              const replacement = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              if (replacement) onReplace(replacement)
            }}
          />
          <Button
            type="button"
            variant="danger"
            disabled={busy}
            aria-label={'Remove ' + file.filename}
            onClick={onRemove}
          >
            <X size={16} /> Remove
          </Button>
        </div>
      )}
    </div>
  )
}
export default function ClaimWorkspace({
  claimId,
  role,
  onBack,
  feedback,
}: {
  claimId: string
  role: Role
  onBack: () => void
  feedback: Feedback
}) {
  const { data, loading, error, reload } = useRemote<Detail>(
    'claims/' + claimId,
  )
  const config = useRemote<typeof DEFAULT_SETTINGS>('settings')
  const staff = useRemote<{ users: PortalUser[] }>(
    ['admin', 'secretary'].includes(role)
      ? 'users?role=surveyor&available=true'
      : null,
  )
  const [busy, setBusy] = useState(false),
    [dialog, setDialog] = useState(''),
    [surveyor, setSurveyor] = useState(''),
    [note, setNote] = useState(''),
    [revision, setRevision] = useState<ReportData | null>(null),
    [removeTarget, setRemoveTarget] = useState<
      Detail['attachments'][number] | null
    >(null)
  async function changeAttachment(attachmentId: string, replacement?: File) {
    if (replacement && replacement.size > 8 * 1024 * 1024) {
      feedback('Choose a file of up to 8 MB.', true)
      return
    }
    setBusy(true)
    try {
      const form = replacement ? new FormData() : undefined
      if (form && replacement) form.append('file', replacement)
      const result = await api<{ message: string }>(
        'attachments/' + attachmentId,
        replacement ? 'PATCH' : 'DELETE',
        form,
      )
      setRemoveTarget(null)
      feedback(result.message)
      reload()
    } catch (error) {
      feedback((error as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  async function mutate(action: string, body: unknown = {}) {
    setBusy(true)
    try {
      await api('claims/' + claimId + '/' + action, 'POST', body)
      setDialog('')
      feedback(
        action === 'deliver'
          ? 'Report and invoice sent successfully.'
          : 'Claim updated successfully.',
      )
      reload()
    } catch (error) {
      feedback((error as Error).message, true)
      if (action === 'deliver') reload()
    } finally {
      setBusy(false)
    }
  }
  if (loading) return <Skeleton />
  if (error || !data)
    return <ErrorState message={error || 'Claim unavailable.'} retry={reload} />
  const {
    claim,
    request,
    client,
    profile,
    findings,
    report,
    invoice,
    attachments,
    activity,
  } = data
  const allowed = (action: Action) => canTransition(role, claim.status, action)
  const staffRole = ['admin', 'secretary'].includes(role),
    admin = role === 'admin',
    isClient = role === 'client'
  const canEditRequest =
    staffRole && !(STATUS.slice(7) as readonly string[]).includes(claim.status)
  const canUploadRequest = canUploadAttachment(role, claim.status, 'request')
  const canFindings = canUploadAttachment(role, claim.status, 'findings')
  const actions = (Object.keys(ACTIONS) as Action[]).filter(
    (action) =>
      action !== 'submit' &&
      allowed(action) &&
      !(action === 'invoice' && !invoice) &&
      !(action === 'approve' && !report),
  )
  const onAction = (action: Action) => {
    setNote('')
    setSurveyor(data.surveyor?._id || '')
    setDialog(action)
  }
  return (
    <div className="space-y-6">
      <div>
        <button
          className="p-text-link flex items-center gap-2 mb-4"
          onClick={onBack}
        >
          <ArrowLeft size={16} /> All claims
        </button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500 mb-1">
              {claim.reference || 'Awaiting claim registration'}
            </p>
            <h1 className="p-page-title">
              {request.registration} · {formatTitleCase(request.category)}
            </h1>
            <p className="text-sm text-slate-500 mt-2">
              Submitted {displayDate(claim.createdAt)}
            </p>
          </div>
          <Badge status={claim.status} />
        </div>
      </div>
      <Panel title="Claim progress">
        <div className="p-progress">
          {STATUS.slice(0, 11)
            .filter((s) => s !== STATUS[6])
            .map((s) => (
              <div
                key={s}
                className={
                  (STATUS.indexOf(claim.status) >= STATUS.indexOf(s) &&
                  claim.status !== 'Cancelled'
                    ? 'done '
                    : '') + (claim.status === s ? 'current' : '')
                }
              >
                <span />
                <small>{formatTitleCase(s)}</small>
              </div>
            ))}
        </div>
        {claim.status === STATUS[6] && (
          <p className="p-warning">
            Corrections requested
            {!isClient && claim.revisionNote ? ': ' + claim.revisionNote : ''}
          </p>
        )}
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-5">
            {actions.map((a) => (
              <Button
                key={a}
                variant={
                  a === 'cancel'
                    ? 'danger'
                    : a === 'revise'
                      ? 'secondary'
                      : 'primary'
                }
                onClick={() => onAction(a)}
              >
                {labels[a]}
              </Button>
            ))}
          </div>
        )}
      </Panel>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Panel
          title="Survey information"
          action={
            canEditRequest && (
              <Button
                variant="secondary"
                onClick={() => setDialog('edit-request')}
              >
                Edit details
              </Button>
            )
          }
        >
          <div className="p-detail-grid">
            <div>
              <span>
                <ClipboardList size={15} /> Service
              </span>
              <b>{formatTitleCase(request.category)}</b>
            </div>
            <div>
              <span>
                <CalendarDays size={15} /> Incident date
              </span>
              <b>{dateOnly(request.incidentDate)}</b>
            </div>
            <div>
              <span>
                <MapPin size={15} /> Location
              </span>
              <b>{formatTitleCase(request.location)}</b>
            </div>
            <div>
              <span>External reference</span>
              <b>{request.externalReference || '—'}</b>
            </div>
          </div>
          <p className="text-sm text-slate-500 mt-5 mb-2">
            Incident description
          </p>
          <p className="p-body-text">{request.description}</p>
        </Panel>
        <Panel title="Client & assignment">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-avatar">
                <UserRound size={20} />
              </div>
              <div>
                <b>{formatTitleCase(client.name)}</b>
                <p className="text-sm text-slate-500">
                  {formatTitleCase(profile?.company) ||
                    (profile?.type === 'insurance'
                      ? 'Insurance Company'
                      : 'Individual Client')}
                </p>
              </div>
            </div>
            <p className="text-sm break-all">{client.email}</p>
            <p className="text-sm">{client.phone || '—'}</p>
            {profile?.address && <p className="text-sm">{profile.address}</p>}
            <div className="border-t border-slate-200 pt-3">
              <p className="text-sm text-slate-500 mb-1">Assigned surveyor</p>
              <b>
                {formatTitleCase(data.surveyor?.name) || 'Awaiting assignment'}
              </b>
            </div>
          </div>
        </Panel>
      </div>
      <Panel title="Supporting documents">
        <div className="space-y-2">
          {attachments.length ? (
            attachments.map((file) => (
              <ClaimAttachment
                key={file._id}
                file={file}
                busy={busy}
                onRemove={() => setRemoveTarget(file)}
                onReplace={(replacement) =>
                  changeAttachment(file._id, replacement)
                }
              />
            ))
          ) : (
            <Empty
              title="No supporting documents"
              text="Photographs and documents attached to this claim will appear here."
            />
          )}
        </div>
        {(canUploadRequest || canFindings) && (
          <div className="mt-4">
            <FileUpload
              claimId={claimId}
              kind={canFindings ? 'findings' : 'request'}
              disabled={busy}
              onDone={reload}
              onError={(m) => feedback(m, true)}
            />
          </div>
        )}
      </Panel>
      {removeTarget && (
        <Confirm
          title="Remove attachment?"
          text={'Remove ' + removeTarget.filename + ' from this claim?'}
          onClose={() => setRemoveTarget(null)}
          onConfirm={() => changeAttachment(removeTarget._id)}
          busy={busy}
        />
      )}
      {!isClient && (findings || canFindings) && (
        <Panel title="Survey findings">
          {canFindings ? (
            <FindingsEditor initial={findings} busy={busy} submit={mutate} />
          ) : (
            <div className="space-y-4">
              {FINDING_FIELDS.map((key) => (
                <div key={key}>
                  <h3 className="p-label">{fieldLabel[key]}</h3>
                  <p className="p-body-text">{findings?.[key] || '—'}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
      {report && (
        <Panel
          title="Survey report"
          action={
            <Badge
              status={report.state === 'approved' ? 'Report Approved' : 'Draft'}
            />
          }
        >
          {admin && claim.status === STATUS[5] && (
            <ReportEditor
              initial={report}
              busy={busy}
              save={(body) => mutate('save-report', body)}
            />
          )}
          <div className="mt-4">
            <DocumentPreview
              claimId={claimId}
              kind="report"
              title={formatTitleCase(report.title)}
            />
          </div>
          {admin && data.revisions.length > 0 && (
            <div className="mt-5">
              <h3 className="p-label mb-3">Revision history</h3>
              <Table head={['Version', 'Action', 'By', 'Date', '']}>
                {data.revisions.map((r) => (
                  <tr key={r._id}>
                    <td>{r.version}</td>
                    <td>
                      {formatTitleCase(r.action)}
                      {r.note && <small className="block">{r.note}</small>}
                    </td>
                    <td>{formatTitleCase(r.actor?.name)}</td>
                    <td>{displayDate(r.createdAt)}</td>
                    <td>
                      <Button
                        variant="ghost"
                        onClick={() => setRevision(r.content)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </Panel>
      )}
      {((admin && claim.status === STATUS[7]) || invoice) && (
        <Panel
          title="Invoice"
          action={
            invoice?.paymentStatus && <Badge status={invoice.paymentStatus} />
          }
        >
          {admin && claim.status === STATUS[7] && config.data && (
            <InvoiceEditor
              initial={invoice}
              config={config.data}
              busy={busy}
              save={(body) => mutate('save-invoice', body)}
            />
          )}
          {invoice && (
            <div className="mt-4 space-y-3">
              <DocumentPreview
                claimId={claimId}
                kind="invoice"
                title={invoice.number || 'Invoice'}
              />
              <div className="flex flex-wrap gap-5 text-sm">
                <span>
                  Total{' '}
                  <b>
                    {invoice.currency} {invoice.total?.toFixed(2)}
                  </b>
                </span>
                <span>
                  Due <b>{dateOnly(invoice.dueDate)}</b>
                </span>
              </div>
              {admin && invoice.state === 'final' && (
                <Button
                  variant="secondary"
                  onClick={() => setDialog('payment')}
                >
                  Update payment
                </Button>
              )}
              {invoice.state === 'final' && (
                <p className="text-sm">
                  Amount paid{' '}
                  <b>
                    {invoice.currency}{' '}
                    {(invoice.paymentStatus === 'Paid'
                      ? invoice.total || 0
                      : invoice.paidAmount || 0
                    ).toFixed(2)}
                  </b>
                </p>
              )}
            </div>
          )}
        </Panel>
      )}
      {admin && data.deliveries.length > 0 && (
        <Panel title="Email delivery history">
          <Table head={['Recipient', 'Status', 'Attempted', 'Sent', 'Details']}>
            {data.deliveries.map((d) => (
              <tr key={d._id}>
                <td>{d.recipient}</td>
                <td>
                  <Badge status={d.status} />
                </td>
                <td>{displayDate(d.createdAt)}</td>
                <td>{displayDate(d.sentAt)}</td>
                <td>{d.error || '—'}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      {!isClient && data.assignments.length > 0 && (
        <Panel title="Assignment history">
          <Table head={['Surveyor', 'Assigned by', 'Assigned', 'Ended']}>
            {data.assignments.map((a) => (
              <tr key={a._id}>
                <td>{formatTitleCase(a.surveyor?.name)}</td>
                <td>{formatTitleCase(a.assignedBy?.name)}</td>
                <td>{displayDate(a.createdAt)}</td>
                <td>{displayDate(a.endedAt)}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}
      <Panel title="Activity history">
        <ActivityTimeline activity={activity} />
      </Panel>
      {dialog === 'assign' && (
        <Dialog title="Assign a surveyor" onClose={() => setDialog('')}>
          <Select
            label="Available surveyor"
            value={surveyor}
            onChange={(e) => setSurveyor(e.target.value)}
          >
            <option value="">Select surveyor</option>
            {staff.data?.users.map((u) => (
              <option value={u._id} key={u._id}>
                {formatTitleCase(u.name)}
              </option>
            ))}
          </Select>
          {staff.error && <ErrorState message={staff.error} />}
          <Button
            className="mt-5"
            disabled={!surveyor}
            busy={busy}
            onClick={() => mutate('assign', { surveyor })}
          >
            Assign claim
          </Button>
        </Dialog>
      )}
      {['revise', 'cancel'].includes(dialog) && (
        <Dialog
          title={dialog === 'revise' ? 'Request corrections' : 'Cancel claim'}
          onClose={() => setDialog('')}
        >
          <TextArea
            label={
              dialog === 'revise'
                ? 'Corrections required'
                : 'Cancellation reason'
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            className="mt-4"
            busy={busy}
            disabled={!note.trim()}
            onClick={() => mutate(dialog, { note })}
          >
            Confirm
          </Button>
        </Dialog>
      )}
      {dialog === 'edit-request' && (
        <Dialog title="Edit claim details" onClose={() => setDialog('')}>
          <RequestFields
            initial={request}
            categories={config.data?.categories || []}
            onSubmit={(body) => mutate('edit-request', body)}
            busy={busy}
            label="Save details"
          />
        </Dialog>
      )}
      {dialog === 'payment' && invoice && (
        <Dialog title="Update invoice payment" onClose={() => setDialog('')}>
          <PaymentForm
            invoice={invoice}
            busy={busy}
            submit={(data) => mutate('payment', data)}
          />
        </Dialog>
      )}
      {dialog &&
        !['assign', 'revise', 'cancel', 'edit-request', 'payment'].includes(
          dialog,
        ) && (
          <Confirm
            title={labels[dialog as Action] || dialog}
            text={
              dialog === 'deliver'
                ? 'Send the finalized report and invoice to the client by email?'
                : dialog === 'approve'
                  ? 'Approve and lock the saved report for client access?'
                  : dialog === 'invoice'
                    ? 'Finalize and lock the saved invoice?'
                    : 'Confirm this claim status change.'
            }
            onClose={() => setDialog('')}
            onConfirm={() => mutate(dialog)}
            busy={busy}
          />
        )}
      {revision && (
        <Dialog
          title="Report revision"
          onClose={() => setRevision(null)}
          drawer
        >
          <h3 className="font-bold mb-4">{formatTitleCase(revision.title)}</h3>
          {['introduction', ...FINDING_FIELDS, 'footer'].map((key) => (
            <div key={key} className="mb-4">
              <b>{formatTitleCase(key)}</b>
              <p className="p-body-text">
                {revision[key as keyof ReportData] || '—'}
              </p>
            </div>
          ))}
        </Dialog>
      )}
    </div>
  )
}

function PaymentForm({
  invoice,
  busy,
  submit,
}: {
  invoice: InvoiceData
  busy: boolean
  submit: (data: { paymentStatus: string; paidAmount: number }) => void
}) {
  const [paymentStatus, setStatus] = useState(
      invoice.paymentStatus || 'Unpaid',
    ),
    [paidAmount, setAmount] = useState(invoice.paidAmount || 0)
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit({ paymentStatus, paidAmount })
      }}
    >
      <Select
        label="Payment status"
        value={paymentStatus}
        onChange={(e) => setStatus(e.target.value)}
      >
        {['Unpaid', 'Partially paid', 'Paid'].map((status) => (
          <option key={status} value={status}>
            {formatTitleCase(status)}
          </option>
        ))}
      </Select>
      {paymentStatus === 'Partially paid' && (
        <Field
          label={'Amount paid (' + invoice.currency + ')'}
          type="number"
          min=".01"
          max={Math.max(0, (invoice.total || 0) - 0.01)}
          step=".01"
          required
          value={paidAmount}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
      )}
      <Button busy={busy}>Save payment status</Button>
    </form>
  )
}
