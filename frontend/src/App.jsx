
import { useState } from 'react'

import WattageScanner from './components/WattageScanner'
import ManualApplianceEntry from './components/ManualApplianceEntry'
import SavedAppliances from './components/SavedAppliances'
import UsageTracker from './components/UsageTracker'

import {
  LayoutDashboard,
  Zap,
  Lightbulb,
  Settings,
  Sun,
  Moon,
  Bell,
  TrendingUp,
  Wallet,
  Plug,
  Clock,
} from 'lucide-react'

function App() {
  const [darkMode, setDarkMode] = useState(true)
  const [activePage, setActivePage] = useState('Dashboard')
  const [activeTab, setActiveTab] = useState('scanner')

  const theme = darkMode
    ? 'bg-slate-950 text-white'
    : 'bg-slate-100 text-slate-900'

  const card = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const navigation = [
    { label: 'Dashboard', icon: <LayoutDashboard /> },
    { label: 'Consumption', icon: <Zap /> },
    { label: 'Appliances', icon: <Plug /> },
    { label: 'Energy Advisor', icon: <Lightbulb /> },
    { label: 'Settings', icon: <Settings /> },
  ]

  return (
    <div className={`min-h-screen ${theme}`}>

      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 hidden h-screen w-64 border-r p-6 lg:block ${card}`}>
        <h1 className="mb-10 text-2xl font-bold text-emerald-400">
          ⚡ Smart Watt
        </h1>

        <nav className="space-y-4">
          {navigation.map((item) => (
            <NavItem
              key={item.label}
              icon={item.icon}
              label={item.label}
              active={activePage === item.label}
              onClick={() => setActivePage(item.label)}
              darkMode={darkMode}
            />
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="p-5 lg:ml-64 lg:p-10">

        {/* Header */}
        <header className="mb-10 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">
              Electricity Management
            </p>

            <h2 className="text-3xl font-bold">
              {activePage}
            </h2>
          </div>

          <div className="flex items-center gap-3">

            <button
              type="button"
              className="rounded-xl border border-slate-500 p-3"
              aria-label="Notifications"
            >
              <Bell size={20} />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-xl border border-slate-500 p-3"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>

          </div>
        </header>

        {/* Dashboard */}
        {activePage === 'Dashboard' && (
          <>
            <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

              <StatCard
                title="Total Consumption"
                value="0 kWh"
                icon={<Zap />}
                darkMode={darkMode}
              />

              <StatCard
                title="Estimated Bill"
                value="₹0.00"
                icon={<Wallet />}
                darkMode={darkMode}
              />

              <StatCard
                title="Appliances"
                value="View Appliances"
                icon={<Plug />}
                onClick={() => setActivePage('Appliances')}
                darkMode={darkMode}
              />

              <StatCard
                title="Energy Saved"
                value="0 kWh"
                icon={<TrendingUp />}
                darkMode={darkMode}
              />

            </section>

            {/* Monthly Consumption */}
            <section className={`mt-8 rounded-2xl border p-6 ${card}`}>
              <h3 className="text-xl font-semibold">
                Monthly Consumption
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                Your electricity usage analytics will appear here.
              </p>

              <div className="mt-8 flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-500">
                <p className="text-slate-400">
                  Consumption chart coming soon
                </p>
              </div>
            </section>

            {/* Energy Advisor */}
            <section className={`mt-6 rounded-2xl border p-6 ${card}`}>
              <h3 className="text-xl font-semibold">
                Smart Energy Advisor
              </h3>

              <p className="mt-3 text-slate-400">
                Start tracking your electricity usage to receive
                energy-saving recommendations.
              </p>
            </section>
          </>
        )}

        {/* Appliances */}
        {activePage === 'Appliances' && (
          <section className={`rounded-2xl border p-6 ${card}`}>

            <div className="mb-6">
              <h3 className="text-xl font-bold">
                Appliance Management
              </h3>

              <p className="mt-2 text-sm text-slate-400">
                Add appliances, scan wattage, manage saved appliances
                and track daily electricity usage.
              </p>
            </div>

            {/* Tabs */}
            <div className="mb-6 flex flex-wrap gap-3">

              {/* Image Scanner */}
              <button
                type="button"
                onClick={() => setActiveTab('scanner')}
                className={`flex items-center gap-2 rounded-xl px-5 py-3 font-semibold transition ${
                  activeTab === 'scanner'
                    ? 'bg-emerald-500 text-white'
                    : darkMode
                      ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Zap size={18} />
                Image Scanner
              </button>

              {/* Manual Entry */}
              <button
                type="button"
                onClick={() => setActiveTab('manual')}
                className={`flex items-center gap-2 rounded-xl px-5 py-3 font-semibold transition ${
                  activeTab === 'manual'
                    ? 'bg-emerald-500 text-white'
                    : darkMode
                      ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Plug size={18} />
                Manual Entry
              </button>

              {/* Usage Tracker */}
              <button
                type="button"
                onClick={() => setActiveTab('usage')}
                className={`flex items-center gap-2 rounded-xl px-5 py-3 font-semibold transition ${
                  activeTab === 'usage'
                    ? 'bg-emerald-500 text-white'
                    : darkMode
                      ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                      : 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Clock size={18} />
                Usage Tracker
              </button>

            </div>

            {/* Image Scanner */}
            {activeTab === 'scanner' && (
              <WattageScanner />
            )}

            {/* Manual Entry */}
            {activeTab === 'manual' && (
              <ManualApplianceEntry darkMode={darkMode} />
            )}

            {/* Usage Tracker */}
            {activeTab === 'usage' && (
              <UsageTracker darkMode={darkMode} />
            )}

            {/* Saved Appliances */}
            <SavedAppliances darkMode={darkMode} />

          </section>
        )}

        {/* Consumption */}
        {activePage === 'Consumption' && (
          <section className={`rounded-2xl border p-6 ${card}`}>
            <h3 className="text-xl font-semibold">
              Electricity Consumption
            </h3>

            <p className="mt-3 text-slate-400">
              Consumption analytics will be implemented next.
            </p>
          </section>
        )}

        {/* Energy Advisor */}
        {activePage === 'Energy Advisor' && (
          <section className={`rounded-2xl border p-6 ${card}`}>
            <h3 className="text-xl font-semibold">
              Smart Energy Advisor
            </h3>

            <p className="mt-3 text-slate-400">
              Personalized energy-saving recommendations will appear here.
            </p>
          </section>
        )}

        {/* Settings */}
        {activePage === 'Settings' && (
          <section className={`rounded-2xl border p-6 ${card}`}>
            <h3 className="text-xl font-semibold">
              Settings
            </h3>

            <p className="mt-3 text-slate-400">
              Application settings will be available here.
            </p>
          </section>
        )}

      </main>
    </div>
  )
}

/* Navigation Item */
function NavItem({ icon, label, active, onClick, darkMode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
        active
          ? 'bg-emerald-500/15 text-emerald-400'
          : darkMode
            ? 'text-slate-400 hover:bg-slate-800'
            : 'text-slate-600 hover:bg-slate-200'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}

/* Dashboard Statistics Card */
function StatCard({ title, value, icon, onClick, darkMode }) {
  const cardStyle = darkMode
    ? 'border-slate-700 bg-slate-900 text-white'
    : 'border-slate-200 bg-white text-slate-900'

  const content = (
    <>
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-slate-400">
          {title}
        </p>

        <span className="text-emerald-400">
          {icon}
        </span>
      </div>

      <h3 className="text-2xl font-bold">
        {value}
      </h3>
    </>
  )

  const className =
    `w-full rounded-2xl border p-6 text-left transition ${cardStyle}`

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${className} cursor-pointer hover:border-emerald-500 hover:scale-[1.02]`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>
      {content}
    </div>
  )
}

export default App
