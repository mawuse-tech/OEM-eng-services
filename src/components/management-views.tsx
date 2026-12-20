'use client'
import { useState, type FormEvent } from 'react'
import { Plus, Search, UserPlus, ArrowUpRight } from 'lucide-react'
import { api, displayDate } from '@/lib/api'
import { formatTitleCase } from '@/lib/formatters'
import { DEFAULT_SETTINGS } from '@/lib/domain'
import type { PortalUser } from '@/lib/portal-types'
import type { Feedback } from './claim-workspace'
import {
  Badge,
  Button,
  Dialog,
  Empty,
  ErrorState,
  Field,
  Panel,
  Select,
  Skeleton,
  Table,
  TextArea,
} from './portal-ui'
import { useRemote } from './use-remote'
export function UsersView({
  actor,
  feedback,
}: {
  actor: PortalUser
  feedback: Feedback
}) {
  const [role, setRole] = useState(''),
    [search, setSearch] = useState(''),
    [edit, setEdit] = useState<PortalUser | null>(null),
    [invite, setInvite] = useState(false),
    [busy, setBusy] = useState(false)
  const remote = useRemote<{ users: PortalUser[] }>(
    'users?role=' + encodeURIComponent(role),
  )
  const users =
    remote.data?.users.filter((u) =>
      (u.name + ' ' + u.email + ' ' + (u.profile?.company || ''))
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) || []
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    const form = new FormData(e.currentTarget)
    const body: Record<string, unknown> = Object.fromEntries(form)
    for (const key of ['name', 'company']) {
      const value = body[key]
      if (typeof value === 'string') body[key] = formatTitleCase(value)
    }
    if (edit && actor.role === 'admin') {
      body.active = form.get('active') === 'true'
      if (edit.role === 'surveyor')
        body.available = form.get('available') === 'true'
    }
    try {
      const result = await api<{ message: string }>(
        'users' + (edit ? '/' + edit._id : ''),
        edit ? 'PATCH' : 'POST',
        body,
      )
      feedback(result.message)
      setEdit(null)
      setInvite(false)
      remote.reload()
    } catch (error) {
      feedback((error as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  async function resend(user: PortalUser) {
    setBusy(true)
    try {
      const result = await api<{ message: string }>(
        'users/' + user._id,
        'PATCH',
        { resend: true },
      )
      feedback(result.message)
    } catch (error) {
      feedback((error as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Panel
      title="People & accounts"
      action={
        actor.role === 'admin' && (
          <Button onClick={() => setInvite(true)}>
            <UserPlus size={17} /> Invite staff
          </Button>
        )
      }
    >
      <div className="p-filters">
        <label className="p-search">
          <Search size={17} />
          <input
            placeholder="Search people"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Select
          label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">All roles</option>
          {(actor.role === 'admin'
            ? ['admin', 'secretary', 'surveyor', 'client']
            : ['surveyor', 'client']
          ).map((r) => (
            <option key={r} value={r}>
              {formatTitleCase(r)}
            </option>
          ))}
        </Select>
      </div>
      {remote.loading ? (
        <Skeleton />
      ) : remote.error ? (
        <ErrorState message={remote.error} retry={remote.reload} />
      ) : users.length ? (
        <Table head={['Name', 'Role', 'Status', 'Availability', 'Actions']}>
          {users.map((u) => (
            <tr key={u._id}>
              <td>
                <b>{formatTitleCase(u.name)}</b>
                <small className="block">{u.email}</small>
                {u.profile?.company && (
                  <small className="block">
                    {formatTitleCase(u.profile.company)}
                  </small>
                )}
              </td>
              <td>{formatTitleCase(u.role)}</td>
              <td>
                <Badge
                  status={
                    !u.active ? 'Inactive' : u.verifiedAt ? 'Active' : 'Pending'
                  }
                />
              </td>
              <td>
                {u.role === 'surveyor'
                  ? u.available
                    ? 'Available'
                    : 'Unavailable'
                  : '—'}
              </td>
              <td>
                {u.role !== 'admin' &&
                  (actor.role === 'admin' || u.role === 'client') && (
                    <Button variant="secondary" onClick={() => setEdit(u)}>
                      Manage <ArrowUpRight size={14} />
                    </Button>
                  )}
                {actor.role === 'admin' && !u.verifiedAt && u.active && (
                  <Button variant="ghost" busy={busy} onClick={() => resend(u)}>
                    Resend invitation
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty
          title="No matching accounts"
          text="New clients and staff will appear here."
        />
      )}
      {(invite || edit) && (
        <Dialog
          title={
            invite
              ? 'Invite a staff member'
              : 'Manage ' + formatTitleCase(edit?.name)
          }
          onClose={() => {
            setInvite(false)
            setEdit(null)
          }}
        >
          <form onSubmit={save} className="space-y-4">
            <Field
              label="Full name"
              name="name"
              required
              defaultValue={edit?.name}
              titleCase
            />
            {invite && (
              <>
                <Field label="Email" name="email" type="email" required />
                <Select label="Staff role" name="role">
                  <option value="secretary">Secretary</option>
                  <option value="surveyor">Surveyor</option>
                </Select>
              </>
            )}
            <Field label="Phone" name="phone" defaultValue={edit?.phone} />
            {edit?.role === 'client' && (
              <>
                <Field
                  label="Company"
                  name="company"
                  defaultValue={edit.profile?.company}
                  titleCase
                />
                <Field
                  label="Address"
                  name="address"
                  defaultValue={edit.profile?.address}
                />
              </>
            )}
            {edit && actor.role === 'admin' && (
              <>
                <Select
                  label="Account status"
                  name="active"
                  defaultValue={String(edit.active)}
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </Select>
                {edit.role === 'surveyor' && (
                  <Select
                    label="Availability"
                    name="available"
                    defaultValue={String(edit.available)}
                  >
                    <option value="true">Available</option>
                    <option value="false">Unavailable</option>
                  </Select>
                )}
              </>
            )}
            <Button busy={busy}>
              {invite ? 'Send invitation' : 'Save changes'}
            </Button>
          </form>
        </Dialog>
      )}
    </Panel>
  )
}
export function SettingsView({ feedback }: { feedback: Feedback }) {
  const remote = useRemote<typeof DEFAULT_SETTINGS>('settings')
  if (remote.loading) return <Skeleton />
  if (remote.error || !remote.data)
    return (
      <ErrorState
        message={remote.error || 'Settings unavailable.'}
        retry={remote.reload}
      />
    )
  return (
    <SettingsForm
      initial={remote.data}
      feedback={feedback}
      reload={remote.reload}
    />
  )
}
function SettingsForm({
  initial,
  feedback,
  reload,
}: {
  initial: typeof DEFAULT_SETTINGS
  feedback: Feedback
  reload: () => void
}) {
  const [data, setData] = useState(initial),
    [busy, setBusy] = useState(false)
  const change = (
    key: keyof typeof DEFAULT_SETTINGS,
    value: string | number | string[],
  ) => setData((d) => ({ ...d, [key]: value }))
  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('settings', 'PATCH', data)
      feedback('Settings saved.')
      reload()
    } catch (error) {
      feedback((error as Error).message, true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="space-y-5" onSubmit={save}>
      <Panel title="Company information">
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['companyName', 'Company name'],
              ['companyEmail', 'Company email'],
              ['companyPhone', 'Phone'],
              ['companyAddress', 'Office address'],
            ] as const
          ).map(([key, label]) => (
            <Field
              key={key}
              label={label}
              required={key === 'companyName' || key === 'companyEmail'}
              type={key === 'companyEmail' ? 'email' : 'text'}
              value={data[key]}
              onChange={(e) => change(key, e.target.value)}
            />
          ))}
        </div>
      </Panel>
      <Panel title="Invoice & claim numbering">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Currency code"
            required
            pattern="[A-Z]{3}"
            value={data.currency}
            onChange={(e) => change('currency', e.target.value.toUpperCase())}
          />
          <Field
            label="Default tax (%)"
            type="number"
            min="0"
            max="100"
            step=".01"
            value={data.taxRate}
            onChange={(e) => change('taxRate', Number(e.target.value))}
          />
          <Field
            label="Payment terms (days)"
            type="number"
            min="0"
            max="365"
            value={data.paymentTermsDays}
            onChange={(e) => change('paymentTermsDays', Number(e.target.value))}
          />
          <Field
            label="Claim prefix"
            required
            value={data.claimPrefix}
            onChange={(e) =>
              change('claimPrefix', e.target.value.toUpperCase())
            }
          />
          <Field
            label="Invoice prefix"
            required
            value={data.invoicePrefix}
            onChange={(e) =>
              change('invoicePrefix', e.target.value.toUpperCase())
            }
          />
        </div>
        <div className="mt-4">
          <TextArea
            label="Default payment instructions"
            value={data.paymentDetails}
            onChange={(e) => change('paymentDetails', e.target.value)}
          />
        </div>
      </Panel>
      <Panel title="Service pricing">
        <p className="text-sm text-slate-500 mb-4">
          Configure optional standard charges used when drafting invoices.
        </p>
        <div className="space-y-3">
          {data.servicePrices.map((item, i) => (
            <div
              className="grid gap-3 sm:grid-cols-[1fr_130px_auto] items-end"
              key={i}
            >
              <Field
                label="Service description"
                value={item.description}
                required
                onChange={(e) =>
                  setData((d) => ({
                    ...d,
                    servicePrices: d.servicePrices.map((p, j) =>
                      i === j ? { ...p, description: e.target.value } : p,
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
                    servicePrices: d.servicePrices.map((p, j) =>
                      i === j ? { ...p, unitPrice: Number(e.target.value) } : p,
                    ),
                  }))
                }
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setData((d) => ({
                    ...d,
                    servicePrices: d.servicePrices.filter((_, j) => i !== j),
                  }))
                }
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
        <Button
          variant="secondary"
          type="button"
          className="mt-4"
          onClick={() =>
            setData((d) => ({
              ...d,
              servicePrices: [
                ...d.servicePrices,
                { description: '', unitPrice: 0 },
              ],
            }))
          }
        >
          <Plus size={16} /> Add standard charge
        </Button>
      </Panel>
      <Panel title="Survey categories">
        <div className="space-y-3">
          {data.categories.map((category, i) => (
            <div className="flex gap-3 items-end" key={i}>
              <div className="flex-1">
                <Field
                  label={'Category ' + (i + 1)}
                  required
                  value={category}
                  onChange={(e) =>
                    change(
                      'categories',
                      data.categories.map((c, j) =>
                        j === i ? e.target.value : c,
                      ),
                    )
                  }
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={data.categories.length === 1}
                onClick={() =>
                  change(
                    'categories',
                    data.categories.filter((_, j) => j !== i),
                  )
                }
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
        <Button
          className="mt-4"
          type="button"
          variant="secondary"
          onClick={() => change('categories', [...data.categories, ''])}
        >
          <Plus size={16} /> Add category
        </Button>
      </Panel>
      <Panel title="Survey report template">
        <div className="space-y-4">
          <Field
            label="Report title"
            required
            value={data.reportTitle}
            onChange={(e) => change('reportTitle', e.target.value)}
          />
          <TextArea
            label="Default introduction"
            value={data.reportIntroduction}
            onChange={(e) => change('reportIntroduction', e.target.value)}
          />
          <TextArea
            label="Default additional notes / footer"
            value={data.reportFooter}
            onChange={(e) => change('reportFooter', e.target.value)}
          />
        </div>
      </Panel>
      <Button busy={busy}>Save application settings</Button>
    </form>
  )
}
