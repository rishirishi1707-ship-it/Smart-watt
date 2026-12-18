
import { useEffect, useState } from 'react'
import {
  Lightbulb,
  Zap,
  TrendingDown,
  RefreshCw,
  AlertCircle,
  Clock,
  Plug,
} from 'lucide-react'

import { apiFetch } from '../api'

export default function EnergyAdvisor({ darkMode = true }) {
  const [advice, setAdvice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchAdvice() {
    try {
      setLoading(true)
      setError('')

      const response = await apiFetch('/api/advisor')
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || result.error || 'Failed to load energy advice.')
      }

      setAdvice(result)
    } catch (err) {
      setError(err.message || 'Unable to load energy advice.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAdvice()
  }, [])

  const cardClass = darkMode
    ? 'bg-slate-800 border-slate-700 text-white'
    : 'bg-white border-slate-200 text-slate-800'

  const mutedClass = darkMode ? 'text-slate-400' : 'text-slate-500'

  if (loading) {
    return (
      <div className={`flex items-center justify-center py-16 ${mutedClass}`}>
        <RefreshCw className="mr-2 h-5 w-5 animate-spin" />
        Loading energy advice...
      </div>
    )
  }

  if (error) {
    return (
      <div className={`rounded-xl border p-6 ${cardClass}`}>
        <div className="flex items-center gap-2 text-red-500">
          <AlertCircle size={20} />
          <span className="font-semibold">Unable to load recommendations</span>
        </div>
        <p className={`mt-2 text-sm ${mutedClass}`}>{error}</p>
        <button
          onClick={fetchAdvice}
          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    )
  }

  if (!advice) {
    return (
      <div className={`rounded-xl border p-6 ${cardClass}`}>
        <p className={mutedClass}>No energy recommendations are available yet.</p>
        <button
          onClick={fetchAdvice}
          className="mt-4 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
    )
  }

  const summary = advice.summary || {}
  const recommendations = advice.recommendations || []
  const applianceUsage = advice.appliance_usage || advice.appliances || []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Energy Advisor</h2>
          <p className={`mt-1 text-sm ${mutedClass}`}>
            Insights and recommendations based on your electricity usage.
          </p>
        </div>

        <button
          onClick={fetchAdvice}
          className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm ${
            darkMode
              ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard
          icon={<Zap size={20} />}
          title="Total Consumption"
          value={`${Number(summary.total_consumption || advice.total_consumption || 0).toFixed(2)} kWh`}
          darkMode={darkMode}
        />

        <SummaryCard
          icon={<TrendingDown size={20} />}
          title="Potential Savings"
          value={`${Number(summary.potential_savings || advice.potential_savings || 0).toFixed(2)} kWh`}
          darkMode={darkMode}
        />

        <SummaryCard
          icon={<Lightbulb size={20} />}
          title="Recommendations"
          value={recommendations.length}
          darkMode={darkMode}
        />
      </div>

      <section className={`rounded-xl border p-5 ${cardClass}`}>
        <div className="mb-4 flex items-center gap-2">
          <Plug className="text-blue-500" size={20} />
          <h3 className="font-semibold">Appliance Consumption</h3>
        </div>

        {applianceUsage.length === 0 ? (
          <p className={`text-sm ${mutedClass}`}>
            No appliance usage data is available yet.
          </p>
        ) : (
          <div className="space-y-4">
            {applianceUsage.map((item, index) => {
              const name = item.appliance_name || item.name || 'Appliance'
              const consumption = Number(
                item.consumption ?? item.total_consumption ?? item.kwh ?? 0
              )

              const maxConsumption = Math.max(
                ...applianceUsage.map((appliance) =>
                  Number(
                    appliance.consumption ??
                    appliance.total_consumption ??
                    appliance.kwh ??
                    0
                  )
                ),
                1
              )

              const percentage = Math.min(
                (consumption / maxConsumption) * 100,
                100
              )

              return (
                <div key={item.id || item.appliance_id || index}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium">{name}</span>
                    <span className={mutedClass}>
                      {consumption.toFixed(2)} kWh
                    </span>
                  </div>

                  <div
                    className={`h-2 overflow-hidden rounded-full ${
                      darkMode ? 'bg-slate-700' : 'bg-slate-100'
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-blue-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section className={`rounded-xl border p-5 ${cardClass}`}>
        <div className="mb-4 flex items-center gap-2">
          <Lightbulb className="text-yellow-500" size={20} />
          <h3 className="font-semibold">Energy Saving Recommendations</h3>
        </div>

        {recommendations.length === 0 ? (
          <p className={`text-sm ${mutedClass}`}>
            No recommendations available yet. Add appliance usage data to receive suggestions.
          </p>
        ) : (
          <div className="space-y-3">
            {recommendations.map((item, index) => (
              <div
                key={item.id || index}
                className={`rounded-lg border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900/40'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-yellow-500/10 p-2 text-yellow-500">
                    <Lightbulb size={18} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="font-medium">
                      {item.title || item.appliance_name || 'Energy saving tip'}
                    </h4>

                    <p className={`mt-1 text-sm ${mutedClass}`}>
                      {item.description || item.message || item.recommendation || ''}
                    </p>

                    {item.estimated_savings != null && (
                      <p className="mt-2 text-sm font-medium text-green-500">
                        Estimated savings: {item.estimated_savings} kWh
                      </p>
                    )}

                    {item.priority && (
                      <span className="mt-2 inline-block rounded-full bg-blue-500/10 px-2 py-1 text-xs text-blue-500">
                        {item.priority} priority
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div
        className={`flex items-start gap-3 rounded-xl border p-4 ${
          darkMode
            ? 'border-blue-900/50 bg-blue-950/30'
            : 'border-blue-200 bg-blue-50'
        }`}
      >
        <Clock className="mt-0.5 shrink-0 text-blue-500" size={19} />
        <div>
          <h4 className="text-sm font-semibold">Energy saving estimate</h4>
          <p className={`mt-1 text-sm ${mutedClass}`}>
            Reducing unnecessary electricity usage can help lower your overall
            consumption. Actual savings depend on your appliances and usage habits.
          </p>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ icon, title, value, darkMode }) {
  return (
    <div
      className={`rounded-xl border p-5 ${
        darkMode
          ? 'border-slate-700 bg-slate-800 text-white'
          : 'border-slate-200 bg-white text-slate-800'
      }`}
    >
      <div className="mb-3 flex items-center gap-2 text-blue-500">
        {icon}
        <span className="text-sm font-medium">{title}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  )
}
