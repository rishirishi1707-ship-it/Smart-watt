
import { useState } from 'react'
import {
  User,
  Palette,
  Info,
  Moon,
  Sun,
  CheckCircle,
} from 'lucide-react'

function Settings({ darkMode, setDarkMode }) {
  const [profileName, setProfileName] = useState('Smart Watt User')
  const [email, setEmail] = useState('')

  const card = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const input = darkMode
    ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'

  const muted = darkMode ? 'text-slate-400' : 'text-slate-500'

  return (
    <div className="space-y-6">

      {/* Profile Settings */}
      <section className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center gap-3 mb-6">
          <User className="text-emerald-500" size={22} />
          <div>
            <h3 className="text-lg font-semibold">User Profile</h3>
            <p className={`text-sm ${muted}`}>
              Manage your basic profile information.
            </p>
          </div>
        </div>

        <div className="space-y-4 max-w-xl">
          <div>
            <label className="block text-sm mb-2">Display Name</label>
            <input
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className={`w-full rounded-xl border px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 ${input}`}
              placeholder="Enter your name"
            />
          </div>

          <div>
            <label className="block text-sm mb-2">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`w-full rounded-xl border px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 ${input}`}
              placeholder="Enter your email"
            />
          </div>
        </div>
      </section>

      {/* Appearance Settings */}
      <section className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center gap-3 mb-6">
          <Palette className="text-emerald-500" size={22} />
          <div>
            <h3 className="text-lg font-semibold">Appearance</h3>
            <p className={`text-sm ${muted}`}>
              Choose your preferred application theme.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => setDarkMode(false)}
            className={`flex items-center gap-3 rounded-xl border px-5 py-4 transition ${
              !darkMode
                ? 'border-emerald-500 bg-emerald-500/10'
                : darkMode
                  ? 'border-slate-700 hover:bg-slate-800'
                  : 'border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Sun className="text-amber-500" size={22} />
            <span>Light Mode</span>
            {!darkMode && <CheckCircle className="text-emerald-500" size={18} />}
          </button>

          <button
            onClick={() => setDarkMode(true)}
            className={`flex items-center gap-3 rounded-xl border px-5 py-4 transition ${
              darkMode
                ? 'border-emerald-500 bg-emerald-500/10'
                : 'border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Moon className="text-blue-400" size={22} />
            <span>Dark Mode</span>
            {darkMode && <CheckCircle className="text-emerald-500" size={18} />}
          </button>
        </div>
      </section>

      {/* Application Information */}
      <section className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center gap-3 mb-4">
          <Info className="text-emerald-500" size={22} />
          <div>
            <h3 className="text-lg font-semibold">Application Information</h3>
            <p className={`text-sm ${muted}`}>
              Details about Smart Watt.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className={muted}>Application</span>
            <span className="font-medium">Smart Watt</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className={muted}>Version</span>
            <span className="font-medium">1.0.0</span>
          </div>

          <div className="flex justify-between gap-4">
            <span className={muted}>Platform</span>
            <span className="font-medium">Web Application</span>
          </div>
        </div>
      </section>

    </div>
  )
}

export default Settings
