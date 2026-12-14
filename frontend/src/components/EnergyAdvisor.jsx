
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

import { apiUrl } from '../api'

function EnergyAdvisor({ darkMode }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const card = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const muted = darkMode ? 'text-slate-400' : 'text-slate-500'

  const fetchAdvice = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(apiUrl('/api/advisor/1'))
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Could not load energy advice')
      }

      setData(result)
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAdvice()
  }, [])

  if (loading) {
    return (
      <div className={`rounded-2xl border p-10 text-center ${card}`}>
        <RefreshCw className="mx-auto animate-spin text-emerald-500" size={30} />
        <p className={`mt-4 ${muted}`}>
          Analyzing your electricity usage...
        </p>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center gap-3 text-red-500">
          <AlertCircle size={22} />
          <p>{error}</p>
        </div>

        <button
          onClick={fetchAdvice}
          className="mt-5 rounded-xl bg-emerald-500 px-5 py-2.5 text-white"
        >
          Try Again
        </button>
      </div>
    )
  }

  const appliances = data?.appliances || []
  const recommendations = data?.recommendations || []

  const totalUnits = Number(
    data?.summary?.total_consumption_units || 0
  )

  const possibleSavings = recommendations.reduce(
    (sum, item) => sum + Number(item.estimated_savings_units || 0),
    0
  )

  const maxUnits = Math.max(
    ...appliances.map((item) => Number(item.total_units || 0)),
    0
  )

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <Lightbulb className="text-emerald-500" size={25} />
            Smart Energy Advisor
          </h3>

          <p className={`mt-1 text-sm ${muted}`}>
            Personalized insights based on your recorded appliance usage.
          </p>
        </div>

        <button
          onClick={fetchAdvice}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-600"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Analysis Period */}
      <div className={`flex items-center gap-2 rounded-xl border p-4 ${card}`}>
        <Clock className="text-emerald-500" size={19} />

        <p className={`text-sm ${muted}`}>
          Analysis period:
          <span className="ml-2 font-medium text-current">
            {data?.period?.from} to {data?.period?.to}
          </span>
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        <SummaryCard
          title="Appliances Analyzed"
          value={data?.summary?.total_appliances ?? 0}
          suffix="appliances"
          icon={Plug}
          color="text-purple-500"
          card={card}
          muted={muted}
        />

        <SummaryCard
          title="Recorded Consumption"
          value={totalUnits.toFixed(3)}
          suffix="kWh"
          icon={Zap}
          color="text-emerald-500"
          card={card}
          muted={muted}
        />

        <SummaryCard
          title="Potential Unit Savings"
          value={possibleSavings.toFixed(3)}
          suffix="kWh"
          icon={TrendingDown}
          color="text-blue-500"
          card={card}
          muted={muted}
        />

      </div>

      {/* Appliance Consumption */}
      <section className={`rounded-2xl border p-6 ${card}`}>
        <h3 className="text-lg font-semibold">
          Appliance Consumption Ranking
        </h3>

        <p className={`mt-1 text-sm ${muted}`}>
          Appliances ranked by recorded electricity consumption.
        </p>

        {appliances.length === 0 ? (
          <p className={`py-8 text-center ${muted}`}>
            No appliances found. Add appliances to get started.
          </p>
        ) : (
          <div className="mt-6 space-y-5">
            {appliances.map((appliance) => {
              const units = Number(appliance.total_units || 0)

              const percentage = maxUnits > 0
                ? (units / maxUnits) * 100
                : 0

              return (
                <div key={appliance.appliance_id}>
                  <div className="flex flex-wrap justify-between gap-2 mb-2">
                    <div>
                      <p className="font-medium">
                        {appliance.appliance_name}
                        <span className={`ml-2 text-xs ${muted}`}>
                          #{appliance.appliance_id}
                        </span>
                      </p>

                      <p className={`text-xs mt-1 ${muted}`}>
                        {appliance.category || 'Uncategorized'}
                        {' · '}
                        {appliance.wattage} W
                        {' · '}
                        Quantity: {appliance.quantity}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-semibold text-emerald-500">
                        {units.toFixed(3)} kWh
                      </p>

                      <p className={`text-xs ${muted}`}>
                        {appliance.usage_records} usage records
                      </p>
                    </div>
                  </div>

                  <div className={`h-3 overflow-hidden rounded-full ${
                    darkMode ? 'bg-slate-800' : 'bg-slate-100'
                  }`}>
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Recommendations */}
      <section className={`rounded-2xl border p-6 ${card}`}>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-500">
            <Lightbulb size={23} />
          </div>

          <div>
            <h3 className="text-lg font-semibold">
              Energy-Saving Recommendations
            </h3>

            <p className={`text-sm ${muted}`}>
              Suggestions based on your recorded usage.
            </p>
          </div>
        </div>

        {recommendations.length === 0 ? (
          <p className={`mt-6 text-center py-6 ${muted}`}>
            No recommendations available yet.
            Record appliance usage to receive suggestions.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            {recommendations.map((item, index) => (
              <div
                key={`${item.title}-${index}`}
                className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800/50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                    <TrendingDown size={19} />
                  </div>

                  <div className="flex-1">
                    <h4 className="font-semibold">
                      {item.title}
                    </h4>

                    <p className={`mt-2 text-sm leading-6 ${muted}`}>
                      {item.description}
                    </p>

                    <p className="mt-3 text-sm font-semibold text-emerald-500">
                      Potential reduction: {Number(
                        item.estimated_savings_units || 0
                      ).toFixed(3)} kWh
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className={`text-xs leading-5 ${muted}`}>
        These are estimates based on recorded appliance usage and an
        illustrative 10% reduction. Actual savings depend on usage habits
        and electricity tariffs. This is not a measurement of total
        household meter consumption.
      </p>

    </div>
  )
}

function SummaryCard({
  title,
  value,
  suffix,
  icon: Icon,
  color,
  card,
  muted,
}) {
  return (
    <div className={`rounded-2xl border p-5 ${card}`}>
      <div className="flex items-center justify-between">
        <p className={`text-sm ${muted}`}>{title}</p>

        <div className={`rounded-xl bg-slate-500/10 p-3 ${color}`}>
          <Icon size={22} />
        </div>
      </div>

      <h3 className="mt-5 text-2xl font-bold">
        {value}
      </h3>

      <p className={`mt-1 text-xs ${muted}`}>
        {suffix}
      </p>
    </div>
  )
}

export default EnergyAdvisor
