import { NavLink, Outlet, useLocation } from 'react-router-dom'
import Icon from './Icons'
import ToastStack from './ToastStack'
import { useAuth } from '../lib/auth'
import { useDispatch } from '../lib/dispatch'
import { clockWithSeconds, relativeTime } from '../lib/format'
import { useTicker } from '../lib/useTicker'

const NAV = [
  { to: '/', label: 'Live board', icon: 'board', end: true },
  { to: '/incidents', label: 'Incident log', icon: 'log' },
  { to: '/responders', label: 'Units', icon: 'units' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
]

const TITLES = {
  '/': ['Operations board', 'Live incidents, units on the ground and the next dispatch'],
  '/incidents': ['Incident log', 'Every report with its dispatch trail and notes'],
  '/responders': ['Units', 'Availability, duty status and last known position'],
  '/reports': ['Reports', 'Volume, response times and compliance'],
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const { summary, transport, lastSync, incidents, loadState, refresh } = useDispatch()
  const { pathname } = useLocation()
  const now = useTicker(1000)

  const [title, subtitle] = TITLES[pathname] ?? TITLES['/']
  const critical = incidents.filter((incident) => incident.severity.value === 'critical').length
  const late = incidents.filter((incident) => incident.is_overdue).length
  const unassigned = summary?.incidents?.unassigned ?? 0
  const initials = (user?.name ?? 'DC')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')

  return (
    <div className="min-h-screen bg-paper xl:p-4">
      <div className="flex h-screen overflow-hidden bg-surface xl:h-[calc(100vh-2rem)] xl:rounded-2xl xl:border xl:border-line xl:shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
        <aside className="hidden w-[248px] shrink-0 flex-col border-r border-line bg-surface md:flex">
          <div className="flex items-center gap-2.5 px-5 py-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-ink text-white">
              <Icon name="signal" className="size-4" strokeWidth={2} />
            </span>
            <div className="leading-tight">
              <p className="font-condensed text-[15px] font-bold tracking-tight">Dispatch Command</p>
              <p className="text-[11px] text-ink-faint">{user?.role?.label ?? 'Operations'}</p>
            </div>
          </div>

          <nav className="flex flex-col gap-0.5 px-3" aria-label="Sections">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-paper font-semibold text-ink'
                      : 'text-ink-soft hover:bg-paper/70 hover:text-ink'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      name={item.icon}
                      className={`size-4 ${isActive ? 'text-moderate' : 'text-ink-faint'}`}
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.to === '/' ? (
                      <span className="rounded-full bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-soft">
                        {incidents.length}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto px-3 pb-3">
            <div className="rounded-xl border border-line bg-paper p-3">
              <div className="flex items-center justify-between">
                <p className="label">Desk status</p>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`live-dot size-1.5 rounded-full ${transport === 'live' ? 'bg-ok' : 'bg-high'}`}
                  />
                  <span className="font-mono text-[9px] tracking-[0.12em] text-ink-soft uppercase">
                    {transport === 'live' ? 'live' : 'polling'}
                  </span>
                </span>
              </div>

              <dl className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-2">
                <Stat label="Active" value={summary?.incidents?.active ?? incidents.length} />
                <Stat label="Late" value={late} tone="text-critical" />
                <Stat label="No unit" value={unassigned} tone={unassigned > 0 ? 'text-high' : 'text-ink'} />
                <Stat label="Units up" value={summary?.responders?.available ?? 0} tone="text-ok" />
              </dl>

              <button
                type="button"
                onClick={() => refresh({ silent: false })}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface py-1.5 text-[11px] font-semibold text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
              >
                <Icon name="refresh" className="size-3.5" />
                Sync now
              </button>

              <p className="mt-1.5 text-center font-mono text-[9px] text-ink-faint">
                {lastSync ? `synced ${relativeTime(lastSync.toISOString(), now)}` : 'syncing…'}
              </p>
            </div>

            <div className="mt-3 flex items-center gap-2 px-1 py-1">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper font-mono text-[11px] font-semibold text-ink">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-ink">{user?.name}</p>
                <p className="truncate text-[10px] text-ink-faint">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-md p-1 text-ink-faint transition-colors hover:bg-paper hover:text-critical"
              >
                <Icon name="close" className="size-3.5" />
              </button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 md:px-5">
            <div className="min-w-0">
              <h1 className="truncate font-condensed text-[17px] font-bold tracking-tight text-ink">
                {title}
              </h1>
              <p className="truncate text-[11px] text-ink-faint">{subtitle}</p>
            </div>

            <div className="ml-auto flex items-center gap-3">
              {critical > 0 ? (
                <span className="hidden items-center gap-1.5 rounded-full bg-critical/8 px-2.5 py-1 font-mono text-[10px] font-semibold text-critical sm:flex">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-critical" />
                  {critical} critical
                </span>
              ) : null}

              <span className="data hidden text-[13px] text-ink-soft lg:inline">
                {clockWithSeconds(new Date(now))}
              </span>
            </div>
          </header>

          <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 py-2 md:hidden" aria-label="Sections">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] whitespace-nowrap ${
                    isActive ? 'bg-paper font-semibold text-ink' : 'text-ink-soft'
                  }`
                }
              >
                <Icon name={item.icon} className="size-3.5" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <main className="min-h-0 flex-1">
            {loadState === 'error' ? (
              <div className="border-b border-critical/20 bg-critical/6 px-4 py-2 font-mono text-[11px] text-critical">
                Live sync failed. The board is showing the last data it received.
              </div>
            ) : null}
            <Outlet />
          </main>
        </div>
      </div>

      <ToastStack />
    </div>
  )
}

function Stat({ label, value, tone = 'text-ink' }) {
  return (
    <div>
      <dt className="font-mono text-[9px] tracking-[0.12em] text-ink-faint uppercase">{label}</dt>
      <dd className={`data mt-0.5 text-[15px] leading-none ${tone}`}>{value}</dd>
    </div>
  )
}
