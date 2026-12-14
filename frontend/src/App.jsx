
import { useEffect, useState } from 'react'
import { apiUrl } from './api'

import WattageScanner from './components/WattageScanner'
import ManualApplianceEntry from './components/ManualApplianceEntry'
import SavedAppliances from './components/SavedAppliances'
import UsageTracker from './components/UsageTracker'
import MeterReading from './components/MeterReading'
import BillHistory from './components/BillHistory'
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
  // Load previously saved theme
  const [darkMode, setDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('smart-watt-theme')
    return savedTheme ? savedTheme === 'dark' : true
  })

  const [activePage, setActivePage] = useState('Dashboard')
  const [activeTab, setActiveTab] = useState('scanner')

  // Mobile sidebar state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [totalConsumption, setTotalConsumption] = useState(0)
  const [monthlyData, setMonthlyData] = useState([])
  const [recentReadings, setRecentReadings] = useState([])

  const [estimatedBill, setEstimatedBill] = useState(null)
  const [billMonth, setBillMonth] = useState('')

  // Save theme whenever it changes
  useEffect(() => {
    localStorage.setItem(
      'smart-watt-theme',
      darkMode ? 'dark' : 'light'
    )
  }, [darkMode])

  // Close mobile menu when Escape is pressed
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

  // Fetch Dashboard Data
  useEffect(() => {
    if (activePage !== 'Dashboard') return

    const fetchDashboardData = async () => {
      try {
        // Fetch meters
        const metersResponse = await fetch(
          apiUrl('/api/meters?user_id=1')
        )
        const metersData = await metersResponse.json()

        if (!metersResponse.ok) {
          throw new Error('Failed to fetch meters')
        }

        if (!metersData.meters || metersData.meters.length === 0) {
          setTotalConsumption(0)
          setMonthlyData([])
          setEstimatedBill(null)
          setBillMonth('')
          setRecentReadings([])
          return
        }

        const meterId = metersData.meters[0].id

        // Fetch meter readings
        const readingsResponse = await fetch(
          apiUrl(`/api/meters/${meterId}/readings`)
        )

        const readingsData = await readingsResponse.json()

        if (!readingsResponse.ok) {
          throw new Error('Failed to fetch readings')
        }

        const readings = readingsData.readings || []

        // Sort readings from newest to oldest
        const sortedReadings = [...readings].sort(
          (a, b) =>
            new Date(b.reading_date) - new Date(a.reading_date)
        )

        // Get latest five readings and identify previous readings
        const latestReadings = sortedReadings
          .slice(0, 5)
          .map((reading, index) => ({
            ...reading,
            previous_reading_value:
              sortedReadings[index + 1]?.reading_value ?? null,
          }))

        setRecentReadings(latestReadings)

        // Calculate total consumption
        const total = readings.reduce((sum, reading) => {
          return sum + Number(reading.consumed_units || 0)
        }, 0)

        setTotalConsumption(total)

        // Group consumption by month
        const monthlyTotals = {}

        readings.forEach((reading) => {
          if (reading.consumed_units == null) return

          const date = new Date(reading.reading_date + 'T00:00:00')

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

        setMonthlyData(chartData)

        // Fetch saved bills
        const billsResponse = await fetch(
          apiUrl(`/api/bills/?meter_id=${meterId}`)
        )

        const billsData = await billsResponse.json()

        if (!billsResponse.ok) {
          throw new Error('Failed to fetch bills')
        }

        const bills = billsData.bills || []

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

      } catch (error) {
        console.error('Dashboard fetch error:', error)
      }
    }

    fetchDashboardData()
  }, [activePage])

  // Theme Styling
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

  // Sidebar Navigation
  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Consumption', icon: Zap },
    { label: 'Appliances', icon: Plug },
    { label: 'Bill History', icon: Receipt },
    { label: 'Energy Advisor', icon: Lightbulb },
    { label: 'Settings', icon: SettingsIcon },
  ]

  // Navigate and close mobile menu
  const handleNavigation = (page) => {
    setActivePage(page)
    setMobileMenuOpen(false)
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
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">

          {/* Background Overlay */}
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 w-full h-full bg-black/60"
          />

          {/* Mobile Drawer */}
          <aside
            className={`relative z-10 flex flex-col w-72 max-w-[85vw] h-full border-r p-5 shadow-2xl ${sidebar}`}
          >

            {/* Mobile Drawer Header */}
            <div className="flex items-center justify-between mb-10">

              <div className="flex items-center gap-3">
                <div className="bg-emerald-500 p-2 rounded-xl">
                  <Zap size={25} className="text-white" />
                </div>

                <div>
                  <h1 className="text-xl font-bold">Smart Watt</h1>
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
                title="Close menu"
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

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className={`md:hidden shrink-0 p-2 rounded-lg ${
                darkMode
                  ? 'hover:bg-slate-800'
                  : 'hover:bg-slate-100'
              }`}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              title="Open menu"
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

            {/* Notification Centre */}
            <NotificationCenter darkMode={darkMode} />

            {/* Theme Toggle */}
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
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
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
                  subtitle={billMonth || 'Calculate a bill to see it here'}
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
              <section className={`mt-8 rounded-2xl border p-4 md:p-6 ${card}`}>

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
                    <ResponsiveContainer width="100%" height="100%">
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
                          stroke={darkMode ? '#263449' : '#e2e8f0'}
                        />

                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: 13,
                          }}
                          dy={12}
                        />

                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: darkMode ? '#94a3b8' : '#64748b',
                            fontSize: 12,
                          }}
                          width={45}
                          domain={[0, 'auto']}
                        />

                        <Tooltip
                          cursor={{
                            fill: darkMode ? '#1e293b' : '#f1f5f9',
                          }}
                          contentStyle={{
                            backgroundColor: darkMode
                              ? '#0f172a'
                              : '#ffffff',
                            border: `1px solid ${
                              darkMode ? '#334155' : '#e2e8f0'
                            }`,
                            borderRadius: '12px',
                            color: darkMode ? '#ffffff' : '#0f172a',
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
              <section className={`mt-8 rounded-2xl border p-4 md:p-6 ${card}`}>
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
                  darkMode ? 'border-slate-800' : 'border-slate-200'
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

          {/* Energy Advisor */}
          {activePage === 'Energy Advisor' && (
            <EnergyAdvisor darkMode={darkMode} />
          )}

          {/* Settings */}
          {activePage === 'Settings' && (
            <Settings
              darkMode={darkMode}
              setDarkMode={setDarkMode}
            />
          )}

        </div>
      </main>
    </div>
  )
}


// Reusable Sidebar Content
function SidebarContent({
  navItems,
  activePage,
  onNavigate,
  darkMode,
  mutedText,
}) {
  return (
    <>
      {/* Branding */}
      <div className="flex items-center gap-3 mb-10">
        <div className="bg-emerald-500 p-2 rounded-xl">
          <Zap size={25} className="text-white" />
        </div>

        <div>
          <h1 className="text-xl font-bold">Smart Watt</h1>
          <p className={`text-xs ${mutedText}`}>
            Electricity Tracker
          </p>
        </div>
      </div>

      {/* Navigation */}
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

      {/* Energy Tip */}
      <div
        className={`mt-auto rounded-xl p-4 ${
          darkMode ? 'bg-slate-800' : 'bg-slate-100'
        }`}
      >
        <div className="flex items-center gap-2 text-emerald-500 mb-2">
          <Lightbulb size={18} />
          <span className="font-semibold text-sm">Energy Tip</span>
        </div>

        <p className={`text-xs leading-5 ${mutedText}`}>
          Switch off unused appliances to reduce unnecessary electricity consumption.
        </p>
      </div>
    </>
  )
}


// Stat Card Component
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


// Sidebar Navigation Item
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


// Appliance Tab Button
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
