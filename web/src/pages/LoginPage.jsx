import { useState } from 'react'
import { useAuth } from '../lib/auth'

const SAMPLE = [
  'INC-261203-0001  fire        critical   dispatched',
  'INC-261203-0004  flood       moderate   reported',
  'FD-Alpha-1       en route    14.6019, 120.9862',
  'EMS-Bravo-2      on scene    14.5941, 120.9772',
]

export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)

    try {
      await login(email.trim(), password)
    } catch (exception) {
      setError(exception.message)
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-paper">
      <section className="relative hidden w-[52%] flex-col justify-between overflow-hidden bg-ink px-10 py-10 text-white lg:flex">
        <div>
          <span className="flex size-9 items-center justify-center bg-live font-condensed text-sm font-bold text-ink">
            DC
          </span>
          <h1 className="mt-10 font-condensed text-[44px] leading-[0.95] font-semibold tracking-tight">
            Dispatch
            <br />
            Command
          </h1>
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-white/60">
            One board for the reports coming in from the citizen app, the units on the ground, and
            every decision the desk makes about them.
          </p>
        </div>

        <div className="font-mono text-[11px] leading-6 text-white/35">
          {SAMPLE.map((line) => (
            <p key={line} className="whitespace-pre">
              {line}
            </p>
          ))}
        </div>

        <div className="absolute -right-24 -bottom-24 size-72 rounded-full border border-white/10" />
        <div className="absolute -right-8 -bottom-8 size-40 rounded-full border border-live/30" />
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <p className="font-mono text-[10px] tracking-[0.18em] text-ink-faint uppercase">
            Dispatch personnel
          </p>
          <h2 className="mt-2 font-condensed text-2xl font-semibold tracking-tight">Sign in to the board</h2>

          <label className="mt-8 block">
            <span className="label">Email</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-moderate"
              placeholder="dispatch@dispatch.test"
            />
          </label>

          <label className="mt-4 block">
            <span className="label">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full border border-line bg-surface px-3 py-2 text-[15px] outline-none focus:border-moderate"
              placeholder="••••••••"
            />
          </label>

          {error ? (
            <p role="alert" className="mt-4 border-l-2 border-critical bg-critical/6 px-3 py-2 text-[13px] text-critical">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="mt-6 w-full bg-ink px-4 py-2.5 font-condensed text-[15px] font-semibold text-white transition-colors hover:bg-ink/90 disabled:opacity-60"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="mt-6 border-t border-line pt-4 font-mono text-[11px] leading-relaxed text-ink-faint">
            Demo accounts · password “password”
            <br />
            dispatch@dispatch.test · admin@dispatch.test
          </p>
        </form>
      </section>
    </div>
  )
}
