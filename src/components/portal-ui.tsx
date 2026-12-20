'use client'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import {
  X,
  LoaderCircle,
  Upload,
  FileText,
  ExternalLink,
  Inbox,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
} from 'lucide-react'
import Link from 'next/link'
import { api } from '@/lib/api'
import { formatTitleCase } from '@/lib/formatters'

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={'portal-brand ' + (light ? 'text-white' : 'text-[#102941]')}
    >
      <span className="portal-mark">
        <i />
        <i />
        <i />
      </span>
      <span>
        <b>OEM</b>
        <small>ENGINEERING SERVICES</small>
      </span>
    </Link>
  )
}
export function Button({
  children,
  variant = 'primary',
  busy = false,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  busy?: boolean
}) {
  return (
    <button
      {...props}
      className={'p-btn p-btn-' + variant + ' ' + className}
      disabled={busy || props.disabled}
    >
      {busy && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  )
}
export function Field({
  label,
  titleCase = false,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  titleCase?: boolean
}) {
  const generatedId = useId()
  const id = props.id ?? generatedId
  const [visible, setVisible] = useState(false)
  const isPassword = props.type === 'password'
  const input = (
    <input
      {...props}
      id={id}
      type={isPassword && visible ? 'text' : props.type}
      defaultValue={
        titleCase && typeof props.defaultValue === 'string'
          ? formatTitleCase(props.defaultValue)
          : props.defaultValue
      }
      onBlur={(e) => {
        if (titleCase)
          e.currentTarget.value = formatTitleCase(e.currentTarget.value)
        props.onBlur?.(e)
      }}
    />
  )
  return (
    <div className="p-field">
      <label htmlFor={id}>{label}</label>
      {isPassword ? (
        <div className="p-password-field">
          {input}
          <button
            type="button"
            className="p-password-toggle"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-controls={id}
            disabled={props.disabled}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? (
              <EyeOff size={18} aria-hidden="true" />
            ) : (
              <Eye size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      ) : (
        input
      )}
    </div>
  )
}
export function TextArea({
  label,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="p-field">
      <span>{label}</span>
      <textarea rows={4} {...props} />
    </label>
  )
}
export function Select({
  label,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="p-field">
      <span>{label}</span>
      <select {...props}>{children}</select>
    </label>
  )
}
export function Panel({
  title,
  action,
  children,
  className = '',
}: {
  title?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={'p-panel ' + className}>
      {(title || action) && (
        <div className="p-panel-heading">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Badge({ status }: { status: string }) {
  const color = [
    'Completed',
    'Report Approved',
    'Report and Invoice Sent',
    'Paid',
    'Active',
    'Verified',
  ].includes(status)
    ? 'green'
    : [
          'Cancelled',
          'Revision Required',
          'Unpaid',
          'Inactive',
          'Failed',
        ].includes(status)
      ? 'red'
      : [
            'Request Submitted',
            'Findings Submitted',
            'Under Review',
            'Partially paid',
            'Pending',
          ].includes(status)
        ? 'amber'
        : 'blue'
  return (
    <span className={'p-badge p-badge-' + color}>
      <i />
      {formatTitleCase(status)}
    </span>
  )
}
export function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string | number
  icon?: ReactNode
}) {
  return (
    <div className="p-summary">
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <div className="p-summary-icon">{icon || <FileText size={18} />}</div>
      </div>
      <strong>{value}</strong>
    </div>
  )
}
export function Empty({
  title = 'Nothing to show yet',
  text = 'New records will appear here.',
}: {
  title?: string
  text?: string
}) {
  return (
    <div className="p-empty">
      <Inbox size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  )
}
export function ErrorState({
  message,
  retry,
}: {
  message: string
  retry?: () => void
}) {
  return (
    <div role="alert" className="p-error">
      <AlertCircle size={18} />
      <span>{message}</span>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  )
}
export function Skeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <div className="p-skeleton h-20" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div className="p-skeleton h-32" key={i} />
        ))}
      </div>
      <div className="p-skeleton h-64" />
    </div>
  )
}
export function Toast({
  message,
  error,
  onClose,
}: {
  message: string
  error?: boolean
  onClose: () => void
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 6500)
    return () => clearTimeout(timer)
  }, [message, onClose])
  return (
    <div role="status" className={'p-toast ' + (error ? 'p-toast-error' : '')}>
      <span>{message}</span>
      <button aria-label="Dismiss message" onClick={onClose}>
        <X size={18} />
      </button>
    </div>
  )
}
export function Dialog({
  title,
  children,
  onClose,
  drawer = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    titleId = useId()
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'p-dialog ' + (drawer ? 'p-drawer' : '')}
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="p-dialog-inner">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 id={titleId}>{title}</h2>
          <button onClick={onClose} aria-label="Close dialog">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Confirm({
  title,
  text,
  confirmLabel = 'Confirm',
  onClose,
  onConfirm,
  busy,
}: {
  title: string
  text: string
  confirmLabel?: string
  onClose: () => void
  onConfirm: () => void
  busy: boolean
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-sm text-slate-600 mb-6">{text}</p>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button busy={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
export function Table({
  head,
  children,
}: {
  head: string[]
  children: ReactNode
}) {
  return (
    <div className="overflow-x-auto">
      <table className="p-table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
export function Pagination({
  page,
  total,
  pageSize,
  onPage,
}: {
  page: number
  total: number
  pageSize: number
  onPage: (page: number) => void
}) {
  return (
    <div className="p-pagination">
      <span>
        {total
          ? (page - 1) * pageSize + 1 + '–' + Math.min(page * pageSize, total)
          : 0}{' '}
        of {total} records
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={17} />
        </Button>
        <Button
          variant="secondary"
          disabled={page * pageSize >= total}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight size={17} />
        </Button>
      </div>
    </div>
  )
}
export function FileUpload({
  claimId,
  kind,
  disabled = false,
  onDone,
  onError,
}: {
  claimId: string
  kind: 'request' | 'findings'
  disabled?: boolean
  onDone: () => void
  onError: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  async function upload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        const form = new FormData()
        form.append('file', file)
        form.append('kind', kind)
        await api('claims/' + claimId + '/attachments', 'POST', form)
      }
      onDone()
    } catch (error) {
      onError((error as Error).message)
      onDone()
    } finally {
      setBusy(false)
    }
  }
  return (
    <label className="p-upload">
      <Upload size={20} />
      <span>{busy ? 'Uploading files…' : 'Choose supporting files'}</span>
      <small>PDF, JPEG, PNG, WebP · 8 MB per file</small>
      <input
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        disabled={busy || disabled}
        onChange={(e) => {
          void upload(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}
export function DocumentPreview({
  claimId,
  kind,
  title,
}: {
  claimId: string
  kind: 'report' | 'invoice'
  title: string
}) {
  const [open, setOpen] = useState(false)
  const url = '/api/claims/' + claimId + '/' + kind + '.pdf'
  return (
    <div className="p-document">
      <FileText size={28} />
      <div className="flex-1">
        <b>{title}</b>
        <small>PDF document</small>
      </div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Preview
      </Button>
      <a className="p-btn p-btn-secondary" href={url + '?download=1'}>
        Download
      </a>
      {open && (
        <Dialog title={title} onClose={() => setOpen(false)} drawer>
          <a
            className="p-btn p-btn-secondary mb-3"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            Open / print PDF <ExternalLink size={15} />
          </a>
          <iframe
            className="w-full h-[72vh] border border-slate-200 rounded-lg"
            title={title}
            src={url}
          />
        </Dialog>
      )}
    </div>
  )
}
