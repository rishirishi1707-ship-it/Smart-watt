
import { useState } from 'react'
import {
  Zap,
  ArrowRight,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'
import { apiUrl } from '../api'

export default function AuthScreen({ darkMode = true, onAuthenticated }) {
  const [screen, setScreen] = useState('welcome')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const dark = darkMode

  const pageClass = dark
    ? 'bg-slate-950 text-white'
    : 'bg-slate-50 text-slate-900'

  const cardClass = dark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const inputClass = dark
    ? 'bg-slate-950 border-slate-700 text-white placeholder-slate-500'
    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'

  function switchScreen(nextScreen) {
    setError('')
    setScreen(nextScreen)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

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

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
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
              email: email.trim().toLowerCase(),
              password,
            }
          : {
              email: email.trim().toLowerCase(),
              password,
            }

      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed.')
      }

      if (!data.token || !data.user) {
        throw new Error('The server returned an incomplete login response.')
      }

      onAuthenticated?.(data.token, data.user)
    } catch (err) {
      setError(
        err.message || 'Unable to connect to Smart Watt. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main
      className={`min-h-screen flex items-center justify-center px-5 py-10 ${pageClass}`}
    >
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Zap size={27} className="text-white" fill="white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Smart Watt</h1>
              <p className="text-xs text-emerald-500 font-medium">
                Electricity Tracker
              </p>
            </div>
          </div>
        </div>

        <section className={`rounded-3xl border p-7 sm:p-9 shadow-xl ${cardClass}`}>
          {screen === 'welcome' ? (
            <div className="text-center">
              <div className="mx-auto mb-6 w-20 h-20 rounded-3xl bg-emerald-500/10 flex items-center justify-center">
                <Zap size={42} className="text-emerald-500" />
              </div>

              <p className="text-sm font-semibold text-emerald-500 mb-3">
                SMART ENERGY MANAGEMENT
              </p>

              <h2 className="text-3xl font-bold leading-tight mb-4">
                Take control of your electricity usage.
              </h2>

              <p className={`text-sm leading-6 mb-8 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                Track meter readings, manage appliances, understand your
                electricity bills and discover ways to save energy.
              </p>

              <button
                type="button"
                onClick={() => switchScreen('register')}
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-3.5 flex items-center justify-center gap-2 transition"
              >
                Get Started <ArrowRight size={18} />
              </button>

              <p className={`text-sm mt-6 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchScreen('login')}
                  className="text-emerald-500 font-semibold hover:underline"
                >
                  Login
                </button>
              </p>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => switchScreen('welcome')}
                className="text-sm text-emerald-500 hover:underline mb-5"
              >
                ← Back
              </button>

              <div className="mb-7">
                <h2 className="text-2xl font-bold mb-2">
                  {screen === 'register' ? 'Create your account' : 'Welcome back'}
                </h2>
                <p className={`text-sm ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {screen === 'register'
                    ? 'Join Smart Watt and start tracking your energy.'
                    : 'Login to continue to your Smart Watt dashboard.'}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {screen === 'register' && (
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Full name
                    </label>
                    <div className="relative">
                      <User size={18} className="absolute left-3 top-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        autoComplete="name"
                        maxLength={100}
                        className={`w-full rounded-xl border py-3 pl-10 pr-4 outline-none focus:border-emerald-500 ${inputClass}`}
                        required
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-3 top-3.5 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      maxLength={120}
                      className={`w-full rounded-xl border py-3 pl-10 pr-4 outline-none focus:border-emerald-500 ${inputClass}`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-3 top-3.5 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete={screen === 'register' ? 'new-password' : 'current-password'}
                      className={`w-full rounded-xl border py-3 pl-10 pr-12 outline-none focus:border-emerald-500 ${inputClass}`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3.5 text-slate-400"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {screen === 'register' && (
                    <p className="text-xs text-slate-400 mt-2">
                      Use at least 8 characters.
                    </p>
                  )}
                </div>

                {screen === 'register' && (
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      Confirm password
                    </label>
                    <div className="relative">
                      <ShieldCheck size={18} className="absolute left-3 top-3.5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        className={`w-full rounded-xl border py-3 pl-10 pr-4 outline-none focus:border-emerald-500 ${inputClass}`}
                        required
                      />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3.5 flex items-center justify-center gap-2 transition"
                >
                  {loading
                    ? 'Please wait...'
                    : screen === 'register'
                      ? 'Create Account'
                      : 'Login'}
                  {!loading && <ArrowRight size={18} />}
                </button>
              </form>

              <p className={`text-sm text-center mt-6 ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                {screen === 'register'
                  ? 'Already registered?'
                  : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() =>
                    switchScreen(screen === 'register' ? 'login' : 'register')
                  }
                  className="text-emerald-500 font-semibold hover:underline"
                >
                  {screen === 'register' ? 'Login' : 'Create account'}
                </button>
              </p>
            </>
          )}
        </section>

        <div className="flex items-center justify-center gap-2 mt-6 text-xs text-slate-400">
          <CheckCircle2 size={14} className="text-emerald-500" />
          Your electricity tracking starts here.
        </div>
      </div>
    </main>
  )
}
