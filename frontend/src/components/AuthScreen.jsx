import { useState } from 'react'
import {
  Zap,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  ShieldCheck,
  CheckCircle2,
  LogIn,
  UserPlus,
  Activity,
  ScanLine,
  ReceiptText,
  House,
  Sparkles,
  Shield,
} from 'lucide-react'

import { apiUrl, readApiResponse } from '../api'

function AuthScreen({ onAuthenticated }) {
  const [screen, setScreen] = useState('welcome')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const changeScreen = (nextScreen) => {
    setError('')
    setScreen(nextScreen)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }

    if (screen === 'register') {
      if (!fullName.trim()) {
        setError('Please enter your full name.')
        return
      }

      if (password.length < 8) {
        setError('Password must contain at least 8 characters.')
        return
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setLoading(true)

    try {
      const endpoint =
        screen === 'register'
          ? '/api/auth/register'
          : '/api/auth/login'

      const body =
        screen === 'register'
          ? {
              full_name: fullName.trim(),
              email: email.trim(),
              password,
            }
          : {
              email: email.trim(),
              password,
            }

      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(
          data?.message ||
          data?.error ||
          'Authentication failed. Please try again.'
        )
      }

      const token = data.token || data.access_token
      const user = data.user

      if (!token || !user) {
        throw new Error('Authentication response is incomplete.')
      }

      onAuthenticated(token, user)
    } catch (err) {
      setError(
        err.message || 'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const features = [
    {
      icon: Activity,
      title: 'Smart Monitoring',
      description: 'Track electricity usage.',
    },
    {
      icon: ScanLine,
      title: 'Appliance Detection',
      description: 'Discover appliance wattage.',
    },
    {
      icon: ReceiptText,
      title: 'Bill Intelligence',
      description: 'Understand your bills.',
    },
  ]

  const inputClass =
    'w-full rounded-xl border border-white/10 bg-[#0B1728] py-3.5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/10'

  const labelClass =
    'mb-2 block text-sm font-medium text-slate-300'

  const isFormScreen =
    screen === 'login' || screen === 'register'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050B16] text-white">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-5 py-3 sm:px-10 sm:py-5 lg:px-16">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400/20 to-emerald-400/10 shadow-lg shadow-cyan-500/10 sm:h-11 sm:w-11">
            <Zap size={24} className="fill-cyan-300 text-cyan-300" />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-wide sm:text-xl">
              SMART<span className="text-cyan-400">WATT</span>
            </h1>
            <p className="text-[9px] tracking-[0.25em] text-slate-500">
              INTELLIGENT ENERGY
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-4 py-2 sm:flex">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          <span className="text-xs text-emerald-300">
            SMART ENERGY PLATFORM
          </span>
        </div>
      </header>

      {/* Welcome */}
      {screen === 'welcome' && (
        <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-5 px-5 pb-7 pt-4 sm:min-h-[calc(100vh-75px)] sm:gap-10 sm:px-10 sm:pb-12 sm:pt-6 lg:grid-cols-2 lg:px-16">

          {/* Hero content */}
          <div className="max-w-xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 sm:mb-7 sm:px-4">
              <Sparkles size={14} className="text-cyan-300" />
              <span className="text-[10px] font-medium tracking-wide text-cyan-200 sm:text-xs">
                THE FUTURE OF ENERGY MANAGEMENT
              </span>
            </div>

            <h2 className="text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">
              POWER YOUR HOME.
              <span className="mt-1 block bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-400 bg-clip-text text-transparent sm:mt-2">
                CONTROL YOUR ENERGY.
              </span>
            </h2>

            <p className="mt-4 max-w-lg text-sm leading-6 text-slate-400 sm:mt-6 sm:text-lg sm:leading-7">
              Take control of your electricity usage with intelligent
              monitoring, appliance insights and smarter bill tracking.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-9 sm:flex sm:flex-row sm:gap-4">
              <button
                type="button"
                onClick={() => changeScreen('choose')}
                className="group flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-3.5 text-sm font-bold text-[#04111B] shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:shadow-cyan-400/30 sm:gap-3 sm:px-7 sm:py-4 sm:text-base"
              >
                Get Started
                <ArrowRight size={18} className="transition group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => changeScreen('login')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-400/5 sm:px-7 sm:py-4 sm:text-base"
              >
                <LogIn size={17} />
                Sign In
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-[10px] text-slate-500 sm:mt-10 sm:gap-5 sm:text-xs">
              <span className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-emerald-400" />
                Secure Account
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-cyan-400" />
                Smart Tracking
              </span>
            </div>
          </div>

          {/* Smart home visual */}
          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute inset-8 rounded-full bg-cyan-400/10 blur-[80px]" />

            <div className="relative rounded-2xl border border-cyan-300/15 bg-gradient-to-br from-[#102238]/90 via-[#0A1729]/95 to-[#07111E] p-4 shadow-2xl shadow-cyan-950/40 sm:rounded-[2rem] sm:p-8">
              <div className="mb-4 flex items-center justify-between sm:mb-7">
                <div>
                  <p className="text-[10px] tracking-widest text-slate-500 sm:text-xs">
                    SMART HOME SYSTEM
                  </p>
                  <h3 className="mt-1 text-base font-semibold sm:text-lg">
                    Energy Overview
                  </h3>
                </div>

                <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-2.5 sm:p-3">
                  <Activity size={20} className="text-emerald-300" />
                </div>
              </div>

              <div className="relative flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-white/5 bg-[#071321] sm:min-h-56 sm:rounded-2xl">
                <div className="absolute h-36 w-36 rounded-full border border-cyan-400/10 sm:h-44 sm:w-44" />
                <div className="absolute h-28 w-28 rounded-full border border-emerald-400/10 sm:h-32 sm:w-32" />

                <div className="relative flex flex-col items-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/30 bg-gradient-to-br from-cyan-400/20 to-emerald-400/10 shadow-xl shadow-cyan-500/10 sm:h-24 sm:w-24 sm:rounded-3xl">
                    <House size={38} strokeWidth={1.5} className="text-cyan-300 sm:h-12 sm:w-12" />
                  </div>

                  <div className="mt-3 flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 sm:mt-4 sm:px-4 sm:py-2">
                    <Zap size={12} className="fill-emerald-300 text-emerald-300" />
                    <span className="text-[9px] font-medium text-emerald-300 sm:text-xs">
                      SMART ENERGY CONTROL
                    </span>
                  </div>
                </div>

                <div className="absolute left-3 top-3 rounded-lg border border-cyan-400/20 bg-[#0B1B2D] p-2 sm:left-5 sm:top-5 sm:rounded-xl sm:p-3">
                  <ScanLine size={17} className="text-cyan-300" />
                </div>

                <div className="absolute bottom-3 right-3 rounded-lg border border-emerald-400/20 bg-[#0B1B2D] p-2 sm:bottom-5 sm:right-5 sm:rounded-xl sm:p-3">
                  <ReceiptText size={17} className="text-emerald-300" />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-5 sm:gap-3">
                <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2 sm:rounded-xl sm:p-3">
                  <Activity size={16} className="mb-1.5 text-cyan-300" />
                  <p className="text-[10px] font-semibold text-white sm:text-xs">
                    Monitor
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    Usage
                  </p>
                </div>

                <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2 sm:rounded-xl sm:p-3">
                  <ScanLine size={16} className="mb-1.5 text-emerald-300" />
                  <p className="text-[10px] font-semibold text-white sm:text-xs">
                    Detect
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    Appliances
                  </p>
                </div>

                <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2 sm:rounded-xl sm:p-3">
                  <ReceiptText size={16} className="mb-1.5 text-yellow-300" />
                  <p className="text-[10px] font-semibold text-white sm:text-xs">
                    Analyze
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    Bills
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Feature highlights */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:col-span-2">
            {features.map((feature) => {
              const Icon = feature.icon

              return (
                <div
                  key={feature.title}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5 transition hover:border-cyan-400/20 hover:bg-cyan-400/[0.03] sm:flex sm:items-start sm:gap-3 sm:p-4"
                >
                  <div className="mb-2 inline-flex rounded-lg bg-cyan-400/10 p-2 sm:mb-0">
                    <Icon size={17} className="text-cyan-300" />
                  </div>

                  <div>
                    <h3 className="text-[10px] font-semibold leading-4 text-white sm:text-sm">
                      {feature.title}
                    </h3>
                    <p className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block">
                      {feature.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Account selection */}
      {screen === 'choose' && (
        <section className="relative z-10 flex min-h-[calc(100vh-65px)] items-center justify-center px-5 py-8">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0A1525]/95 p-6 shadow-2xl shadow-cyan-950/30 sm:p-9">
            <button
              type="button"
              onClick={() => changeScreen('welcome')}
              className="mb-7 flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-300"
            >
              <ArrowLeft size={17} />
              Back to home
            </button>

            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
              <Zap size={27} className="text-cyan-300" />
            </div>

            <h2 className="text-3xl font-bold">
              Welcome to Smart Watt
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-400">
              Choose how you would like to continue.
            </p>

            <div className="mt-8 space-y-4">
              <button
                type="button"
                onClick={() => changeScreen('login')}
                className="group flex w-full items-center justify-between rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.06] p-5 text-left transition hover:border-cyan-300/50 hover:bg-cyan-400/10"
              >
                <div className="flex items-center gap-4">
                  <div className="rounded-xl bg-cyan-400/10 p-3">
                    <LogIn size={23} className="text-cyan-300" />
                  </div>
                  <div>
                    <p className="font-semibold">Login</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Access your existing account
                    </p>
                  </div>
                </div>
                <ArrowRight size={20} className="text-cyan-300 transition group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => changeScreen('register')}
                className="group flex w-full items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] p-5 text-left transition hover:border-emerald-300/50 hover:bg-emerald-400/10"
              >
                <div className="flex items-center gap-4">
                  <div className="rounded-xl bg-emerald-400/10 p-3">
                    <UserPlus size={23} className="text-emerald-300" />
                  </div>
                  <div>
                    <p className="font-semibold">Create Account</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Start your smart energy journey
                    </p>
                  </div>
                </div>
                <ArrowRight size={20} className="text-emerald-300 transition group-hover:translate-x-1" />
              </button>
            </div>

            <div className="mt-7 flex items-center justify-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={15} className="text-emerald-400" />
              Your account is protected
            </div>
          </div>
        </section>
      )}

      {/* Login and registration */}
      {isFormScreen && (
        <section className="relative z-10 flex min-h-[calc(100vh-65px)] items-center justify-center px-5 py-8">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0A1525]/95 p-6 shadow-2xl shadow-cyan-950/30 sm:p-9">
            <button
              type="button"
              onClick={() => changeScreen('choose')}
              className="mb-7 flex items-center gap-2 text-sm text-slate-400 transition hover:text-cyan-300"
            >
              <ArrowLeft size={17} />
              Back
            </button>

            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
              {screen === 'login' ? (
                <LogIn size={26} className="text-cyan-300" />
              ) : (
                <UserPlus size={26} className="text-emerald-300" />
              )}
            </div>

            <h2 className="text-3xl font-bold">
              {screen === 'login' ? 'Welcome Back' : 'Create Account'}
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              {screen === 'login'
                ? 'Sign in to continue to your Smart Watt dashboard.'
                : 'Create your account and start managing your energy.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {screen === 'register' && (
                <div>
                  <label className={labelClass}>Full Name</label>
                  <div className="relative">
                    <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(event) => {
                        setFullName(event.target.value)
                        setError('')
                      }}
                      placeholder="Enter your full name"
                      className={inputClass}
                      autoComplete="name"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass}>Email Address</label>
                <div className="relative">
                  <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setError('')
                    }}
                    placeholder="Enter your email"
                    className={inputClass}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      setError('')
                    }}
                    placeholder="Enter your password"
                    className={`${inputClass} pr-12`}
                    autoComplete={screen === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-cyan-300"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {screen === 'register' && (
                <div>
                  <label className={labelClass}>Confirm Password</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value)
                        setError('')
                      }}
                      placeholder="Confirm your password"
                      className={inputClass}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-4 font-bold text-[#04111B] shadow-lg shadow-cyan-500/15 transition hover:shadow-cyan-400/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#04111B]/30 border-t-[#04111B]" />
                    Please wait...
                  </>
                ) : (
                  <>
                    {screen === 'login'
                      ? 'Login to Smart Watt'
                      : 'Create My Account'}
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-7 text-center text-sm text-slate-500">
              {screen === 'login'
                ? "Don't have an account? "
                : 'Already have an account? '}

              <button
                type="button"
                onClick={() =>
                  changeScreen(screen === 'login' ? 'register' : 'login')
                }
                className="font-semibold text-cyan-300 transition hover:text-emerald-300"
              >
                {screen === 'login' ? 'Register' : 'Login'}
              </button>
            </div>

            <div className="mt-7 flex items-center justify-center gap-2 border-t border-white/5 pt-5 text-xs text-slate-500">
              <ShieldCheck size={15} className="text-emerald-400" />
              Secure authentication
            </div>
          </div>
        </section>
      )}
    </main>
  )
}

export default AuthScreen
