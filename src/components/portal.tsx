'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowUpRight,
  Bell,
  ChartNoAxesCombined,
  ChevronDown,
  ClipboardList,
  FileCheck2,
  Files,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  UserRound,
  Users,
  X,
  CircleDollarSign,
} from 'lucide-react'
import { api, displayDate } from '@/lib/api'
import { formatTitleCase } from '@/lib/formatters'
import { STATUS, type Role } from '@/lib/domain'
import type {
  Activity as ActivityItem,
  ClaimRow,
  Notice,
  PortalUser,
} from '@/lib/portal-types'
import {
  Brand,
  Badge,
  Button,
  Confirm,
  Empty,
  ErrorState,
  Panel,
  Pagination,
  Select,
  Skeleton,
  SummaryCard,
  Table,
  Toast,
} from './portal-ui'
import { useRemote } from './use-remote'
import ClaimWorkspace, { NewRequest, type Feedback } from './claim-workspace'
import { UsersView, SettingsView } from './management-views'

type DashboardData = {
  cards: { label: string; value: number | string }[]
  counts: Record<string, number>
  activities: ActivityItem[]
  revenue?: Record<string, number>
  monthlyRevenue?: {
    month: string
    currency: string
    invoiced: number
    received: number
  }[]
}
const icons = [
  ClipboardList,
  Activity,
  Files,
  FileCheck2,
  ChartNoAxesCombined,
  CircleDollarSign,
]
function DashboardView({
  actor,
  openClaim,
  newRequest,
}: {
  actor: PortalUser
  openClaim: () => void
  newRequest: () => void
}) {
  const { data, error, loading, reload } = useRemote<DashboardData>('dashboard')
  if (loading) return <Skeleton />
  if (error || !data)
    return (
      <ErrorState message={error || 'Dashboard unavailable.'} retry={reload} />
    )
  const max = Math.max(1, ...Object.values(data.counts))
  return (
    <div className="space-y-6">
      <div className="p-welcome">
        <div>
          <p className="text-sm font-semibold text-[#e8a36a]">Your workspace</p>
          <h2>Welcome, {formatTitleCase(actor.name.split(' ')[0])}.</h2>
          <p>
            Here is your{' '}
            {actor.role === 'client' ? 'survey request' : 'claim management'}{' '}
            overview.
          </p>
        </div>
        <Button onClick={actor.role === 'client' ? newRequest : openClaim}>
          {actor.role === 'client' ? (
            <>
              <Plus size={18} /> New request
            </>
          ) : (
            <>
              View claims <ArrowUpRight size={18} />
            </>
          )}
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.cards.map((card, i) => {
          const Icon = icons[i % icons.length]
          return (
            <SummaryCard key={card.label} {...card} icon={<Icon size={19} />} />
          )
        })}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Panel title="Claims by status">
          {Object.entries(data.counts).map(([status, count]) => (
            <div className="p-chart-row" key={status}>
              <span>{formatTitleCase(status)}</span>
              <div>
                <i style={{ width: (count / max) * 100 + '%' }} />
              </div>
              <b>{count}</b>
            </div>
          ))}
        </Panel>
        <Panel title="Recent activity">
          {data.activities.length ? (
            <div className="p-timeline">
              {data.activities.map((item) => (
                <div key={item._id}>
                  <i />
                  <div>
                    <b>{formatTitleCase(item.action)}</b>
                    {item.detail && <p>{item.detail}</p>}
                    <small>
                      {formatTitleCase(item.actor?.name) || 'System'} ·{' '}
                      {displayDate(item.createdAt)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title="No recent activity"
              text="Updates will appear as surveys progress."
            />
          )}
        </Panel>
      </div>
      {actor.role === 'admin' && (
        <Panel title="Monthly invoice performance">
          {data.monthlyRevenue?.length ? (
            <Table
              head={[
                'Month',
                'Currency',
                'Invoiced',
                'Payments received',
                'Outstanding',
              ]}
            >
              {data.monthlyRevenue.map((row) => (
                <tr key={row.month + row.currency}>
                  <td>{row.month}</td>
                  <td>{row.currency}</td>
                  <td>{row.invoiced.toFixed(2)}</td>
                  <td>{row.received.toFixed(2)}</td>
                  <td>{(row.invoiced - row.received).toFixed(2)}</td>
                </tr>
              ))}
            </Table>
          ) : (
            <Empty
              title="No finalized invoices"
              text="Monthly invoice revenue will appear when invoices are finalized."
            />
          )}
        </Panel>
      )}
    </div>
  )
}
function ClaimList({
  role,
  onOpen,
  initialStatus = '',
}: {
  role: Role
  onOpen: (id: string) => void
  initialStatus?: string
}) {
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState(initialStatus),
    [page, setPage] = useState(1)
  const { data, error, loading, reload } = useRemote<{
    claims: ClaimRow[]
    total: number
    page: number
    pageSize: number
  }>('claims?' + new URLSearchParams({ search, status, page: String(page) }))
  return (
    <Panel
      title={role === 'client' ? 'Your survey requests' : 'Claims register'}
    >
      <div className="p-filters">
        <label className="p-search">
          <Search size={18} />
          <input
            aria-label="Search claims"
            placeholder="Search reference, vehicle or category"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </label>
        <Select
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value)
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          {STATUS.map((s) => (
            <option key={s} value={s}>
              {formatTitleCase(s)}
            </option>
          ))}
        </Select>
      </div>
      {loading ? (
        <Skeleton />
      ) : error ? (
        <ErrorState message={error} retry={reload} />
      ) : data?.claims.length ? (
        <>
          <Table
            head={[
              'Claim reference',
              'Vehicle / service',
              ...(role === 'client' ? [] : ['Client']),
              'Status',
              'Updated',
              '',
            ]}
          >
            {data.claims.map((c) => (
              <tr key={c._id}>
                <td>
                  <b>{c.reference || 'Pending registration'}</b>
                </td>
                <td>
                  <b>{c.request?.registration}</b>
                  <small className="block">
                    {formatTitleCase(c.request?.category)}
                  </small>
                </td>
                {role !== 'client' && (
                  <td>{formatTitleCase(c.client?.name) || '—'}</td>
                )}
                <td>
                  <Badge status={c.status} />
                </td>
                <td>{displayDate(c.updatedAt)}</td>
                <td>
                  <Button variant="secondary" onClick={() => onOpen(c._id)}>
                    Open <ArrowUpRight size={14} />
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
          <Pagination
            page={data.page}
            total={data.total}
            pageSize={data.pageSize}
            onPage={setPage}
          />
        </>
      ) : (
        <Empty
          title="No claims found"
          text="Claims matching your search will appear here."
        />
      )}
    </Panel>
  )
}
function NoticeList({
  items,
  onRead,
  onOpen,
  admin = false,
}: {
  items: Notice[]
  onRead: (id: string) => void
  onOpen: (id: string) => void
  admin?: boolean
}) {
  return items.length ? (
    <div className="p-notice-list">
      {items.map((n) => (
        <button
          key={n._id}
          className={'p-notice ' + (!n.readAt ? 'unread' : '')}
          onClick={() => {
            onRead(n._id)
            if (n.claim) onOpen(n.claim)
          }}
        >
          <span className="p-notice-icon">
            <Bell size={16} />
          </span>
          <span className="flex-1 min-w-0">
            <b>{formatTitleCase(n.title)}</b>
            <p>{n.message}</p>
            <small>
              {displayDate(n.createdAt)}
              {admin ? ' · Email ' + formatTitleCase(n.emailStatus) : ''}
            </small>
          </span>
          {!n.readAt && <i />}
        </button>
      ))}
    </div>
  ) : (
    <Empty
      title="You're all caught up"
      text="New notifications will appear here."
    />
  )
}
export default function Portal({ actor }: { actor: PortalUser }) {
  const router = useRouter()
  const [tab, setTab] = useState('dashboard'),
    [claimId, setClaimId] = useState(''),
    [menu, setMenu] = useState(false),
    [notificationsOpen, setNotificationsOpen] = useState(false),
    [confirmSignOut, setConfirmSignOut] = useState(false),
    [signingOut, setSigningOut] = useState(false),
    [toast, setToast] = useState<{ message: string; error?: boolean } | null>(
      null,
    )
  const notice = useRemote<{ items: Notice[]; unread: number }>('notifications')
  const feedback: Feedback = useCallback(
    (message, error) => setToast({ message, error }),
    [],
  )
  const clearToast = useCallback(() => setToast(null), [])
  const navigate = useCallback((next: string) => {
    setTab(next)
    setClaimId('')
    setMenu(false)
    setNotificationsOpen(false)
    window.scrollTo(0, 0)
  }, [])
  const openClaim = useCallback((id: string) => {
    setClaimId(id)
    setTab('claims')
    setNotificationsOpen(false)
    setMenu(false)
    window.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    const timer = setInterval(notice.reload, 30000)
    return () => clearInterval(timer)
  }, [notice.reload])
  async function read(id: string) {
    try {
      await api('notifications/' + id, 'PATCH')
      notice.reload()
    } catch (error) {
      feedback((error as Error).message, true)
    }
  }
  async function logout() {
    setConfirmSignOut(false)
    setSigningOut(true)
    try {
      await api('auth/logout', 'POST', {})
      router.replace('/account/login')
      router.refresh()
    } catch (error) {
      setSigningOut(false)
      feedback((error as Error).message, true)
    }
  }
  const role = actor.role
  const tabs = [
    { key: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    {
      key: 'claims',
      label: role === 'client' ? 'My survey requests' : 'Claims',
      icon: ClipboardList,
    },
    ...(role === 'client'
      ? [{ key: 'new', label: 'New survey request', icon: Plus }]
      : []),
    { key: 'documents', label: 'Reports & invoices', icon: Files },
    ...(role === 'admin' || role === 'secretary'
      ? [{ key: 'users', label: 'People & accounts', icon: Users }]
      : []),
    { key: 'notifications', label: 'Notifications', icon: Bell },
    ...(role === 'admin'
      ? [{ key: 'settings', label: 'Settings', icon: Settings }]
      : []),
  ]
  const title = claimId
    ? 'Claim details'
    : tabs.find((t) => t.key === tab)?.label || 'Overview'
  return (
    <main className="portal p-shell">
      <aside className={'p-sidebar ' + (menu ? 'p-sidebar-open' : '')}>
        <div className="p-side-brand">
          <Brand light />
          <button
            className="lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
        </div>
        <div className="p-role">
          <span className="p-role-dot" />
          {formatTitleCase(role)} workspace
        </div>
        <nav className="p-side-nav">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={tab === key ? 'active' : ''}
              onClick={() => navigate(key)}
            >
              <Icon size={19} />
              <span>{label}</span>
              {key === 'notifications' && !!notice.data?.unread && (
                <b>{notice.data.unread}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="p-side-bottom">
          <a href="/">
            Visit public website <ArrowUpRight size={15} />
          </a>
          <button disabled={signingOut} onClick={() => setConfirmSignOut(true)}>
            <LogOut size={18} /> {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>
      {menu && (
        <button
          className="p-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="p-main">
        <header className="p-topbar">
          <div className="flex items-center gap-4">
            <button
              className="lg:hidden p-icon-btn"
              aria-label="Open navigation"
              onClick={() => setMenu(true)}
            >
              <Menu size={22} />
            </button>
            <span className="text-slate-500 text-sm">
              Workspace / <b className="text-[#102941]">{title}</b>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                className="p-icon-btn relative"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((v) => !v)}
              >
                <Bell size={21} />
                {!!notice.data?.unread && (
                  <span className="p-unread">
                    {notice.data.unread > 99 ? '99+' : notice.data.unread}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <div className="p-notice-dropdown">
                  <div className="p-panel-heading">
                    <h2>Notifications</h2>
                    <button
                      className="p-text-link text-xs"
                      onClick={() => read('all')}
                    >
                      Mark all read
                    </button>
                  </div>
                  <NoticeList
                    items={notice.data?.items.slice(0, 5) || []}
                    onRead={read}
                    onOpen={openClaim}
                  />
                  <Button
                    className="w-full mt-3"
                    variant="secondary"
                    onClick={() => navigate('notifications')}
                  >
                    View all notifications
                  </Button>
                </div>
              )}
            </div>
            <div className="p-user">
              <span className="p-avatar">
                {actor.name.charAt(0).toUpperCase()}
              </span>
              <span className="hidden sm:block">
                <b>{formatTitleCase(actor.name)}</b>
                <small>{formatTitleCase(role)}</small>
              </span>
            </div>
          </div>
        </header>
        <div className="p-content">
          {!claimId && (
            <div className="p-page-heading">
              <div>
                <h1 className="p-page-title">{title}</h1>
                <p>
                  {tab === 'dashboard'
                    ? 'Monitor your activity and ongoing work.'
                    : tab === 'claims'
                      ? 'Review survey requests and follow claim progress.'
                      : tab === 'documents'
                        ? 'Find approved reports and finalized invoices.'
                        : tab === 'settings'
                          ? 'Manage company information and document defaults.'
                          : tab === 'notifications'
                            ? 'Stay informed about updates to your work.'
                            : tab === 'users'
                              ? 'Manage access and account information.'
                              : 'Submit a request for a vehicle assessment.'}
                </p>
              </div>
              {role === 'client' && tab === 'claims' && (
                <Button onClick={() => navigate('new')}>
                  <Plus size={17} /> New request
                </Button>
              )}
            </div>
          )}
          {claimId ? (
            <ClaimWorkspace
              key={claimId}
              claimId={claimId}
              role={role}
              onBack={() => navigate('claims')}
              feedback={feedback}
            />
          ) : tab === 'dashboard' ? (
            <DashboardView
              actor={actor}
              openClaim={() => navigate('claims')}
              newRequest={() => navigate('new')}
            />
          ) : tab === 'claims' ? (
            <ClaimList role={role} onOpen={openClaim} />
          ) : tab === 'documents' ? (
            <DocumentsView onOpen={openClaim} />
          ) : tab === 'new' && role === 'client' ? (
            <NewRequest onCreated={openClaim} feedback={feedback} />
          ) : tab === 'users' && ['admin', 'secretary'].includes(role) ? (
            <UsersView actor={actor} feedback={feedback} />
          ) : tab === 'settings' && role === 'admin' ? (
            <SettingsView feedback={feedback} />
          ) : tab === 'notifications' ? (
            <Panel
              title={
                'Notifications (' + (notice.data?.unread || 0) + ' unread)'
              }
              action={
                <div className="flex gap-2 flex-wrap">
                  {role === 'admin' && (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        try {
                          await api('email-queue', 'POST', {})
                          feedback('Notification queue processed.')
                          notice.reload()
                        } catch (e) {
                          feedback((e as Error).message, true)
                        }
                      }}
                    >
                      Retry email queue
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => read('all')}>
                    Mark all as read
                  </Button>
                </div>
              }
            >
              {notice.error ? (
                <ErrorState message={notice.error} retry={notice.reload} />
              ) : (
                <NoticeList
                  items={notice.data?.items || []}
                  onRead={read}
                  onOpen={openClaim}
                  admin={role === 'admin'}
                />
              )}
            </Panel>
          ) : null}
        </div>
      </div>
      {confirmSignOut && (
        <Confirm
          title="Sign out?"
          text="Are you sure you want to sign out?"
          confirmLabel="Sign out"
          onClose={() => setConfirmSignOut(false)}
          onConfirm={logout}
          busy={signingOut}
        />
      )}
      {toast && <Toast {...toast} onClose={clearToast} />}
    </main>
  )
}
function DocumentsView({ onOpen }: { onOpen: (id: string) => void }) {
  const remote = useRemote<{
    documents: {
      claim: string
      reference: string
      registration: string
      report?: string
      invoice?: string
      paymentStatus?: string
      total?: number
      currency?: string
    }[]
  }>('documents')
  return (
    <Panel title="Reports and invoices">
      {remote.loading ? (
        <Skeleton />
      ) : remote.error ? (
        <ErrorState message={remote.error} retry={remote.reload} />
      ) : remote.data?.documents.length ? (
        <Table
          head={['Claim', 'Vehicle', 'Report', 'Invoice', 'Payment status', '']}
        >
          {remote.data.documents.map((d) => (
            <tr key={d.claim}>
              <td>
                <b>{d.reference}</b>
              </td>
              <td>{d.registration}</td>
              <td>
                {d.report ? (
                  <a
                    className="p-text-link"
                    href={'/api/claims/' + d.claim + '/report.pdf?download=1'}
                  >
                    Download PDF
                  </a>
                ) : (
                  '—'
                )}
              </td>
              <td>
                {d.invoice ? (
                  <>
                    <a
                      className="p-text-link"
                      href={
                        '/api/claims/' + d.claim + '/invoice.pdf?download=1'
                      }
                    >
                      {d.invoice}
                    </a>
                    <small className="block">
                      {d.currency} {d.total?.toFixed(2)}
                    </small>
                  </>
                ) : (
                  '—'
                )}
              </td>
              <td>
                {d.paymentStatus ? <Badge status={d.paymentStatus} /> : '—'}
              </td>
              <td>
                <Button variant="secondary" onClick={() => onOpen(d.claim)}>
                  Open
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty
          title="No finalized documents"
          text="Approved reports and finalized invoices will appear here."
        />
      )}
    </Panel>
  )
}
