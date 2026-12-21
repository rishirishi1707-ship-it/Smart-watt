
import { useEffect, useState } from 'react'

import {
  apiFetch,
  readApiResponse,
  setAuthSession,
  clearAuthSession,
  getAuthToken,
  getAuthUser,
} from './api'

import AuthScreen from './components/AuthScreen'
import WattageScanner from './components/WattageScanner'
import ManualApplianceEntry from './components/ManualApplianceEntry'
import SavedAppliances from './components/SavedAppliances'
import UsageTracker from './components/UsageTracker'
import MeterReading from './components/MeterReading'
import BillHistory from './components/BillHistory'
import TariffManagement from './components/TariffManagement'
import EnergyAdvisor from './components/EnergyAdvisor'
import Settings from './components/Settings'
import NotificationCenter from './components/NotificationCenter'

import {
  LayoutDashboard,
  Zap,
  Lightbulb,
  Settings as SettingsIcon,
  Sun,
  Moon,
  TrendingUp,
  Wallet,
  Plug,
  Receipt,
  Menu,
  X,
  LogOut,
  UserCircle,
} from 'lucide-react'

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('smart-watt-theme')
    return savedTheme ? savedTheme === 'dark' : true
  })

  // Restore an existing login session.
  const [authStatus, setAuthStatus] = useState(
    () => getAuthToken() ? 'loading' : 'logged-out'
  )

  const [user, setUser] = useState(() => getAuthUser())

  const [activePage, setActivePage] = useState('Dashboard')
  const [activeTab, setActiveTab] = useState('scanner')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [totalConsumption, setTotalConsumption] = useState(0)
  const [monthlyData, setMonthlyData] = useState([])
  const [recentReadings, setRecentReadings] = useState([])
  const [estimatedBill, setEstimatedBill] = useState(null)
  const [billMonth, setBillMonth] = useState('')

  // Validate an existing login session.
  useEffect(() => {
    const token = getAuthToken()

    if (!token) {
      setAuthStatus('logged-out')
      setUser(null)
      return
    }

    let cancelled = false

    async function validateSession() {
      try {
        const response = await apiFetch('/api/auth/me')
        const data = await readApiResponse(response)

        if (!response.ok || !data.user) {
          throw new Error(
            data.error || data.message || 'Session expired'
          )
        }

        if (!cancelled) {
          setUser(data.user)
          setAuthStatus('logged-in')
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Session validation failed:', error)

          clearAuthSession()
          setUser(null)
          setAuthStatus('logged-out')
        }
      }
    }

    validateSession()

    return () => {
      cancelled = true
    }
  }, [])

  // Save theme.
  useEffect(() => {
    localStorage.setItem(
      'smart-watt-theme',
      darkMode ? 'dark' : 'light'
    )
  }, [darkMode])

  // Login or registration completed.
  const handleAuthenticated = (token, authenticatedUser) => {
    setAuthSession(token, authenticatedUser)
    setUser(authenticatedUser)

    setAuthStatus('logged-in')
    setActivePage('Dashboard')
    setActiveTab('scanner')
    setMobileMenuOpen(false)

    // Start with a clean dashboard state.
    // Actual data is fetched for the authenticated account.
    setTotalConsumption(0)
    setMonthlyData([])
    setRecentReadings([])
    setEstimatedBill(null)
    setBillMonth('')
  }

  // Logout.
  const handleLogout = () => {
    clearAuthSession()

    setUser(null)
    setAuthStatus('logged-out')
    setActivePage('Dashboard')
    setActiveTab('scanner')
    setMobileMenuOpen(false)

    setTotalConsumption(0)
    setMonthlyData([])
    setRecentReadings([])
    setEstimatedBill(null)
    setBillMonth('')
  }

  // Close mobile menu using Escape.
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [])

  // Fetch dashboard data for the authenticated user.
  useEffect(() => {
    if (authStatus !== 'logged-in' || activePage !== 'Dashboard') {
      return
    }

    let cancelled = false

    const fetchDashboardData = async () => {
      try {
        const metersResponse = await apiFetch('/api/meters')
        const metersData = await readApiResponse(metersResponse)

        if (!metersResponse.ok) {
          throw new Error(
            metersData.error ||
            metersData.message ||
            'Failed to fetch meters'
          )
        }

        if (!metersData.meters || metersData.meters.length === 0) {
          if (!cancelled) {
            setTotalConsumption(0)
            setMonthlyData([])
            setEstimatedBill(null)
            setBillMonth('')
            setRecentReadings([])
          }

          return
        }

        const meterId = metersData.meters[0].id

        const readingsResponse = await apiFetch(
          `/api/meters/${meterId}/readings`
        )

        const readingsData = await readApiResponse(readingsResponse)

        if (!readingsResponse.ok) {
          throw new Error(
            readingsData.error ||
            readingsData.message ||
            'Failed to fetch readings'
          )
        }

        const readings = readingsData.readings || []

        const sortedReadings = [...readings].sort(
          (a, b) =>
            new Date(b.reading_date) - new Date(a.reading_date)
        )

        const latestReadings = sortedReadings
          .slice(0, 5)
          .map((reading, index) => ({
            ...reading,
            previous_reading_value:
              sortedReadings[index + 1]?.reading_value ?? null,
          }))

        const total = readings.reduce(
          (sum, reading) =>
            sum + Number(reading.consumed_units || 0),
          0
        )

        const monthlyTotals = {}

        readings.forEach((reading) => {
          if (reading.consumed_units == null) return

          const date = new Date(
            reading.reading_date + 'T00:00:00'
          )

          const monthKey = `${date.getFullYear()}-${String(
            date.getMonth() + 1
          ).padStart(2, '0')}`

          const monthLabel = date.toLocaleString('en-IN', {
            month: 'short',
            year: 'numeric',
          })

          if (!monthlyTotals[monthKey]) {
            monthlyTotals[monthKey] = {
              month: monthLabel,
              units: 0,
            }
          }

          monthlyTotals[monthKey].units += Number(
            reading.consumed_units
          )
        })

        const chartData = Object.keys(monthlyTotals)
          .sort()
          .map((key) => ({
            month: monthlyTotals[key].month,
            units: Number(monthlyTotals[key].units.toFixed(2)),
          }))

        const billsResponse = await apiFetch(
          `/api/bills/?meter_id=${meterId}`
        )

        const billsData = await readApiResponse(billsResponse)

        if (!billsResponse.ok) {
          throw new Error(
            billsData.error ||
            billsData.message ||
            'Failed to fetch bills'
          )
        }

        const bills = billsData.bills || []

        if (!cancelled) {
          setRecentReadings(latestReadings)
          setTotalConsumption(total)
          setMonthlyData(chartData)

          if (bills.length > 0) {
            const latestBill = bills[0]

            setEstimatedBill(
              Number(latestBill.estimated_amount)
            )

            const monthName = new Date(
              latestBill.billing_year,
              latestBill.billing_month - 1
            ).toLocaleString('en-IN', {
              month: 'long',
              year: 'numeric',
            })

            setBillMonth(monthName)
          } else {
            setEstimatedBill(null)
            setBillMonth('')
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Dashboard fetch error:', error)
        }
      }
    }

    fetchDashboardData()

    return () => {
      cancelled = true
    }
  }, [authStatus, activePage, user?.id])

  // Theme styles.
  const bg = darkMode
    ? 'bg-slate-950 text-white'
    : 'bg-slate-100 text-slate-900'

  const sidebar = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const card = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const mutedText = darkMode
    ? 'text-slate-400'
    : 'text-slate-500'

  // Loading screen while restoring an existing session.
  if (authStatus === 'loading') {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center ${bg}`}
      >
        <div className="w-16 h-16 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
          <Zap size={34} className="text-white" fill="white" />
        </div>

        <h1 className="text-2xl font-bold mt-5">
          Smart Watt
        </h1>

        <p className={`text-sm mt-2 ${mutedText}`}>
          Preparing your energy dashboard...
        </p>

        <div className="mt-6 w-8 h-8 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
      </div>
    )
  }

  // Main navigation.
  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Consumption', icon: Zap },
    { label: 'Appliances', icon: Plug },
    { label: 'Bill History', icon: Receipt },
    { label: 'Tariff Management', icon: Wallet },
    { label: 'Energy Advisor', icon: Lightbulb },
    { label: 'Settings', icon: SettingsIcon },
  ]

  const handleNavigation = (page) => {
    setActivePage(page)
    setMobileMenuOpen(false)
  }

  // Welcome, login and registration.
  if (authStatus === 'logged-out') {
    return (
      <AuthScreen
        darkMode={darkMode}
        onAuthenticated={handleAuthenticated}
      />
    )
  }

  return (
    <div className={`min-h-screen flex ${bg}`}>

      {/* Desktop Sidebar */}
      <aside
        className={`w-64 min-h-screen border-r p-5 hidden md:flex flex-col shrink-0 ${sidebar}`}
      >
        <SidebarContent
          navItems={navItems}
          activePage={activePage}
          onNavigate={handleNavigation}
          darkMode={darkMode}
          mutedText={mutedText}
        />

        <button
          onClick={handleLogout}
          className={`mt-6 flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${
            darkMode
              ? 'text-red-400 hover:bg-red-500/10'
              : 'text-red-600 hover:bg-red-50'
          }`}
        >
          <LogOut size={19} />
          Logout
        </button>
      </aside>

      {/* Mobile Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 w-full h-full bg-black/60"
          />

          <aside
            className={`relative z-10 flex flex-col w-72 max-w-[85vw] h-full border-r p-5 shadow-2xl ${sidebar}`}
          >
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-500 p-2 rounded-xl">
                  <Zap size={25} className="text-white" />
                </div>

                <div>
                  <h1 className="text-xl font-bold">
                    Smart Watt
                  </h1>

                  <p className={`text-xs ${mutedText}`}>
                    Electricity Tracker
                  </p>
                </div>
              </div>

              <button
                onClick={() => setMobileMenuOpen(false)}
                className={`p-2 rounded-lg ${
                  darkMode
                    ? 'hover:bg-slate-800'
                    : 'hover:bg-slate-100'
                }`}
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>

            <SidebarContent
              navItems={navItems}
              activePage={activePage}
              onNavigate={handleNavigation}
              darkMode={darkMode}
              mutedText={mutedText}
            />

            <button
              onClick={handleLogout}
              className="mt-6 flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 hover:bg-red-500/10"
            >
              <LogOut size={19} />
              Logout
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">

        {/* Header */}
        <header
          className={`border-b px-4 md:px-8 py-4 md:py-5 flex items-center justify-between gap-3 ${sidebar}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className={`md:hidden shrink-0 p-2 rounded-lg ${
                darkMode
                  ? 'hover:bg-slate-800'
                  : 'hover:bg-slate-100'
              }`}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={24} />
            </button>

            <div className="min-w-0">
              <h2 className="text-xl md:text-2xl font-bold truncate">
                {activePage}
              </h2>

              <p className={`text-xs md:text-sm ${mutedText}`}>
                Monitor and manage your electricity usage.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 md:gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 mr-2">
              <UserCircle
                size={19}
                className="text-emerald-500"
              />

              <span className="text-sm font-medium max-w-32 truncate">
                {user?.full_name || 'User'}
              </span>
            </div>

            <NotificationCenter darkMode={darkMode} />

            <button
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2 rounded-lg ${
                darkMode
                  ? 'hover:bg-slate-800'
                  : 'hover:bg-slate-100'
              }`}
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {darkMode ? (
                <Sun size={20} />
              ) : (
                <Moon size={20} />
              )}
            </button>
          </div>
        </header>

        <div className="p-4 md:p-8">

          {/* Dashboard */}
          {activePage === 'Dashboard' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <StatCard
                  title="Total Consumption"
                  value={`${totalConsumption.toFixed(2)} kWh`}
                  icon={Zap}
                  color="text-emerald-500"
                  card={card}
                  mutedText={mutedText}
                />

                <StatCard
                  title="Estimated Bill"
                  value={
                    estimatedBill !== null
                      ? `₹${estimatedBill.toFixed(2)}`
                      : 'No bill yet'
                  }
                  subtitle={
                    billMonth || 'Calculate a bill to see it here'
                  }
                  icon={Wallet}
                  color="text-blue-500"
                  card={card}
                  mutedText={mutedText}
                />

                <StatCard
                  title="Appliances"
                  value="Manage"
                  icon={Plug}
                  color="text-purple-500"
                  card={card}
                  mutedText={mutedText}
                />

                <StatCard
                  title="Energy Saved"
                  value="0 kWh"
                  icon={TrendingUp}
                  color="text-orange-500"
                  card={card}
                  mutedText={mutedText}
                />
              </div>

              {/* Monthly Consumption Chart */}
              <section
                className={`mt-8 rounded-2xl border p-4 md:p-6 ${card}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-semibold">
                      Monthly Consumption
                    </h3>

                    <p className={`mt-1 text-sm ${mutedText}`}>
                      Track your electricity usage month by month.
                    </p>
                  </div>

                  <div className="rounded-xl bg-emerald-500/10 px-4 py-2">
                    <p className="text-xs text-emerald-500">
                      Total recorded
                    </p>

                    <p className="text-lg font-bold text-emerald-500">
                      {totalConsumption.toFixed(2)} kWh
                    </p>
                  </div>
                </div>

                <div className="mt-8 h-80 w-full">
                  {monthlyData.length > 0 ? (
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <BarChart
                        data={monthlyData}
                        margin={{
                          top: 25,
                          right: 20,
                          left: 0,
                          bottom: 5,
                        }}
                        barCategoryGap="55%"
                      >
                        <CartesianGrid
                          vertical={false}
                          strokeDasharray="4 4"
                          stroke={
                            darkMode ? '#263449' : '#e2e8f0'
                          }
                        />

                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: darkMode
                              ? '#94a3b8'
                              : '#64748b',
                            fontSize: 13,
                          }}
                          dy={12}
                        />

                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: darkMode
                              ? '#94a3b8'
                              : '#64748b',
                            fontSize: 12,
                          }}
                          width={45}
                          domain={[0, 'auto']}
                        />

                        <Tooltip
                          cursor={{
                            fill: darkMode
                              ? '#1e293b'
                              : '#f1f5f9',
                          }}
                          contentStyle={{
                            backgroundColor: darkMode
                              ? '#0f172a'
                              : '#ffffff',
                            border: `1px solid ${
                              darkMode ? '#334155' : '#e2e8f0'
                            }`,
                            borderRadius: '12px',
                            color: darkMode
                              ? '#ffffff'
                              : '#0f172a',
                            padding: '12px',
                          }}
                          formatter={(value) => [
                            `${Number(value).toFixed(2)} kWh`,
                            'Consumption',
                          ]}
                        />

                        <Bar
                          dataKey="units"
                          name="Consumption"
                          fill="#10b981"
                          barSize={65}
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-500">
                      <p className={`text-center text-sm ${mutedText}`}>
                        No monthly consumption data yet.
                        <br />
                        Add meter readings on the Consumption page.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Recent Meter Readings */}
              <section
                className={`mt-8 rounded-2xl border p-4 md:p-6 ${card}`}
              >
                <div className="mb-6">
                  <h3 className="text-xl font-semibold">
                    Recent Meter Readings
                  </h3>

                  <p className={`mt-2 text-sm ${mutedText}`}>
                    Your latest recorded electricity meter readings.
                  </p>
                </div>

                {recentReadings.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr
                          className={`border-b ${
                            darkMode
                              ? 'border-slate-700'
                              : 'border-slate-200'
                          }`}
                        >
                          <th className="px-4 py-3 font-semibold">
                            Reading Date
                          </th>

                          <th className="px-4 py-3 font-semibold">
                            Previous Reading
                          </th>

                          <th className="px-4 py-3 font-semibold">
                            Current Reading
                          </th>

                          <th className="px-4 py-3 font-semibold">
                            Units Consumed
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {recentReadings.map((reading) => (
                          <tr
                            key={reading.id}
                            className={`border-b ${
                              darkMode
                                ? 'border-slate-800'
                                : 'border-slate-100'
                            }`}
                          >
                            <td className="px-4 py-4">
                              {new Date(
                                reading.reading_date + 'T00:00:00'
                              ).toLocaleDateString('en-IN')}
                            </td>

                            <td className="px-4 py-4">
                              {reading.previous_reading_value == null
                                ? '—'
                                : Number(
                                    reading.previous_reading_value
                                  ).toLocaleString('en-IN')}
                            </td>

                            <td className="px-4 py-4 font-medium">
                              {Number(
                                reading.reading_value
                              ).toLocaleString('en-IN')}
                            </td>

                            <td className="px-4 py-4">
                              {reading.consumed_units == null
                                ? '—'
                                : `${Number(
                                    reading.consumed_units
                                  ).toFixed(2)} kWh`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className={`py-6 text-center ${mutedText}`}>
                    No meter readings available yet.
                  </p>
                )}
              </section>
            </>
          )}

          {/* Consumption */}
          {activePage === 'Consumption' && (
            <MeterReading darkMode={darkMode} />
          )}

          {/* Appliances */}
          {activePage === 'Appliances' && (
            <div>
              <div
                className={`flex flex-wrap gap-3 mb-6 border-b pb-4 ${
                  darkMode
                    ? 'border-slate-800'
                    : 'border-slate-200'
                }`}
              >
                <TabButton
                  label="Image Scanner"
                  active={activeTab === 'scanner'}
                  onClick={() => setActiveTab('scanner')}
                  darkMode={darkMode}
                />

                <TabButton
                  label="Manual Entry"
                  active={activeTab === 'manual'}
                  onClick={() => setActiveTab('manual')}
                  darkMode={darkMode}
                />

                <TabButton
                  label="Usage Tracker"
                  active={activeTab === 'usage'}
                  onClick={() => setActiveTab('usage')}
                  darkMode={darkMode}
                />
              </div>

              {activeTab === 'scanner' && (
                <WattageScanner darkMode={darkMode} />
              )}

              {activeTab === 'manual' && (
                <ManualApplianceEntry darkMode={darkMode} />
              )}

              {activeTab === 'usage' && (
                <UsageTracker darkMode={darkMode} />
              )}

              <div className="mt-8">
                <SavedAppliances darkMode={darkMode} />
              </div>
            </div>
          )}

          {/* Bill History */}
          {activePage === 'Bill History' && (
            <BillHistory darkMode={darkMode} />
          )}

          {/* Tariff Management */}
          {activePage === 'Tariff Management' && (
           <TariffManagement darkMode={darkMode} user={user} />
      )}
          {/* Energy Advisor */}
          {activePage === 'Energy Advisor' && (
            <EnergyAdvisor darkMode={darkMode} />
          )}

          {/* Settings */}
          {activePage === 'Settings' && (
            <Settings
              darkMode={darkMode}
              setDarkMode={setDarkMode}
              user={user}
              onLogout={handleLogout}
            />
          )}
        </div>
      </main>
    </div>
  )
}

// Sidebar content.
function SidebarContent({
  navItems,
  activePage,
  onNavigate,
  darkMode,
  mutedText,
}) {
  return (
    <>
      <div className="flex items-center gap-3 mb-10">
        <div className="bg-emerald-500 p-2 rounded-xl">
          <Zap size={25} className="text-white" />
        </div>

        <div>
          <h1 className="text-xl font-bold">
            Smart Watt
          </h1>

          <p className={`text-xs ${mutedText}`}>
            Electricity Tracker
          </p>
        </div>
      </div>

      <nav className="space-y-2">
        {navItems.map((item) => (
          <NavItem
            key={item.label}
            item={item}
            active={activePage === item.label}
            onClick={() => onNavigate(item.label)}
            darkMode={darkMode}
          />
        ))}
      </nav>

      <div
        className={`mt-auto rounded-xl p-4 ${
          darkMode ? 'bg-slate-800' : 'bg-slate-100'
        }`}
      >
        <div className="flex items-center gap-2 text-emerald-500 mb-2">
          <Lightbulb size={18} />
          <span className="font-semibold text-sm">
            Energy Tip
          </span>
        </div>

        <p className={`text-xs leading-5 ${mutedText}`}>
          Switch off unused appliances to reduce unnecessary electricity consumption.
        </p>
      </div>
    </>
  )
}

// Dashboard statistic card.
function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  card,
  mutedText,
}) {
  return (
    <div className={`rounded-2xl border p-5 ${card}`}>
      <div className="flex items-center justify-between">
        <p className={`text-sm ${mutedText}`}>
          {title}
        </p>

        <div className={`p-3 rounded-xl bg-slate-500/10 ${color}`}>
          <Icon size={22} />
        </div>
      </div>

      <h3 className="text-2xl font-bold mt-5">
        {value}
      </h3>

      {subtitle && (
        <p className={`text-xs mt-2 ${mutedText}`}>
          {subtitle}
        </p>
      )}
    </div>
  )
}

// Sidebar navigation item.
function NavItem({ item, active, onClick, darkMode }) {
  const Icon = item.icon

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
        active
          ? 'bg-emerald-500 text-white'
          : darkMode
            ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
            : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      <Icon size={19} />
      {item.label}
    </button>
  )
}

// Appliance tab button.
function TabButton({ label, active, onClick, darkMode }) {
  return (
    <button
      onClick={onClick}
      className={`px-5 py-2.5 rounded-xl text-sm font-medium transition ${
        active
          ? 'bg-emerald-500 text-white'
          : darkMode
            ? 'bg-slate-500/10 text-slate-400 hover:bg-slate-500/20'
            : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
      }`}
    >
      {label}
    </button>
  )
}

export default App
