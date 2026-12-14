
import { useCallback, useEffect, useState } from 'react'
import {
  Clock,
  Zap,
  CalendarDays,
  History,
  Save,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import { apiUrl } from '../api'

function getTodayDate() {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function UsageTracker({ darkMode }) {
  const [appliances, setAppliances] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [usageDate, setUsageDate] = useState(getTodayDate())
  const [hoursUsed, setHoursUsed] = useState('')
  const [history, setHistory] = useState([])

  const [loading, setLoading] = useState(true)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const selectedAppliance = appliances.find(
    (item) => String(item.id) === String(selectedId)
  )

  const estimatedUnits =
    selectedAppliance && hoursUsed && Number(hoursUsed) > 0
      ? (
          Number(selectedAppliance.wattage) *
          Number(selectedAppliance.quantity) *
          Number(hoursUsed) / 1000
        )
      : 0

  const cardStyle = darkMode
    ? 'bg-slate-950 border-slate-700 text-white'
    : 'bg-white border-slate-200 text-slate-900'

  const inputStyle = darkMode
    ? 'bg-slate-900 border-slate-600 text-white [color-scheme:dark]'
    : 'bg-white border-slate-300 text-slate-900 [color-scheme:light]'

  // Fetch saved appliances
  const fetchAppliances = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        apiUrl('/api/appliances?user_id=1')
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to load appliances.'
        )
      }

      const list = Array.isArray(data.appliances)
        ? data.appliances
        : Array.isArray(data)
          ? data
          : []

      setAppliances(list)

      // Keep the existing selection if it still exists.
      // Otherwise, select the first available appliance.
      setSelectedId((currentId) => {
        const stillExists = list.some(
          (item) => String(item.id) === String(currentId)
        )

        if (stillExists) {
          return currentId
        }

        return list.length > 0 ? String(list[0].id) : ''
      })

    } catch (err) {
      setError(err.message)
      setAppliances([])
      setSelectedId('')
    } finally {
      setLoading(false)
    }
  }, [])

  // Load appliances when the component opens.
  // Also refresh when an appliance is added, edited or deleted.
  useEffect(() => {
    fetchAppliances()

    const handleAppliancesUpdated = () => {
      fetchAppliances()
    }

    window.addEventListener(
      'appliances-updated',
      handleAppliancesUpdated
    )

    return () => {
      window.removeEventListener(
        'appliances-updated',
        handleAppliancesUpdated
      )
    }
  }, [fetchAppliances])

  // Load usage history for the selected appliance.
  useEffect(() => {
    if (!selectedId) {
      setHistory([])
      return
    }

    const controller = new AbortController()

    const fetchHistory = async () => {
      setHistoryLoading(true)
      setError('')

      try {
        const response = await fetch(
          apiUrl(`/api/appliances/${selectedId}/usage`),
          { signal: controller.signal }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.error || data.message || 'Unable to load usage history.'
          )
        }

        setHistory(data.usage_history || [])

      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message)
          setHistory([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setHistoryLoading(false)
        }
      }
    }

    fetchHistory()

    return () => controller.abort()
  }, [selectedId])

  // Save appliance usage.
  const handleSaveUsage = async (event) => {
    event.preventDefault()

    if (!selectedId || !selectedAppliance) {
      setError('Please select a saved appliance from the dropdown.')
      return
    }

    const hours = Number(hoursUsed)

    if (!usageDate) {
      setError('Please select a usage date.')
      return
    }

    if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
      setError('Usage hours must be greater than 0 and at most 24.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(
        apiUrl(`/api/appliances/${selectedId}/usage`),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            usage_date: usageDate,
            hours_used: hours,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to save usage.'
        )
      }

      setSuccess(
        `Usage recorded successfully! Estimated consumption: ${Number(
          data.estimated_units
        ).toFixed(3)} kWh`
      )

      setHoursUsed('')

      // Refresh history after saving.
      const historyResponse = await fetch(
        apiUrl(`/api/appliances/${selectedId}/usage`)
      )

      const historyData = await historyResponse.json()

      if (!historyResponse.ok) {
        throw new Error(
          historyData.error || 'Usage saved, but history could not refresh.'
        )
      }

      setHistory(historyData.usage_history || [])

    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="mt-8 space-y-6">

      {/* Heading */}
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-bold">
          <Clock className="text-emerald-500" size={25} />
          Appliance Usage Tracker
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Track daily appliance usage and estimate electricity consumption.
        </p>
      </div>

      {/* Loading */}
      {loading && (
        <p className="py-6 text-center text-slate-400">
          Loading appliances...
        </p>
      )}

      {/* No appliances */}
      {!loading && appliances.length === 0 && (
        <div className={`rounded-xl border p-6 text-center ${cardStyle}`}>
          <Zap size={30} className="mx-auto mb-3 text-slate-400" />

          <h3 className="font-semibold">
            No appliances available
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Add an appliance before recording its usage.
          </p>

          <button
            type="button"
            onClick={fetchAppliances}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <RefreshCw size={16} />
            Refresh Appliances
          </button>
        </div>
      )}

      {/* Usage Form */}
      {!loading && appliances.length > 0 && (
        <form
          onSubmit={handleSaveUsage}
          className={`rounded-xl border p-6 space-y-5 ${cardStyle}`}
        >

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">
              Record Daily Usage
            </h3>

            <button
              type="button"
              onClick={fetchAppliances}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-500/30 px-3 py-2 text-sm transition hover:bg-slate-500/10 disabled:opacity-50"
            >
              <RefreshCw size={15} />
              Refresh List
            </button>
          </div>

          {/* Appliance Selection */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Select Appliance
            </label>

            <select
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value)
                setError('')
                setSuccess('')
              }}
              required
              className={`w-full rounded-lg border p-3 outline-none focus:border-emerald-500 ${inputStyle}`}
            >
              <option value="" disabled>
                -- Select a saved appliance --
              </option>

              {appliances.map((appliance) => (
                <option
                  key={appliance.id}
                  value={String(appliance.id)}
                >
                  {appliance.appliance_name} - {appliance.wattage} W
                  (Qty: {appliance.quantity})
                </option>
              ))}
            </select>

            {selectedAppliance && (
              <p className="mt-2 text-xs text-emerald-500">
                Selected: {selectedAppliance.appliance_name}
              </p>
            )}
          </div>

          {/* Usage Date */}
          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium">
              <CalendarDays size={17} />
              Usage Date
            </label>

            <input
              type="date"
              value={usageDate}
              max={getTodayDate()}
              onChange={(e) => setUsageDate(e.target.value)}
              className={`w-full rounded-lg border p-3 ${inputStyle}`}
              required
            />
          </div>

          {/* Hours Used */}
          <div>
            <label className="mb-2 block text-sm font-medium">
              Hours Used Per Day
            </label>

            <input
              type="number"
              min="0.01"
              max="24"
              step="0.01"
              value={hoursUsed}
              onChange={(e) => setHoursUsed(e.target.value)}
              placeholder="Example: 8"
              className={`w-full rounded-lg border p-3 ${inputStyle}`}
              required
            />

            <p className="mt-1 text-xs text-slate-400">
              Enter a value between 0 and 24 hours.
            </p>
          </div>

          {/* Estimated Consumption */}
          <div className="rounded-xl bg-emerald-500/10 p-5">
            <div className="flex items-center gap-2 text-emerald-500">
              <Zap size={20} />

              <span className="font-medium">
                Estimated Electricity Consumption
              </span>
            </div>

            <p className="mt-2 text-3xl font-bold text-emerald-500">
              {estimatedUnits.toFixed(3)} kWh
            </p>

            <p className="mt-2 text-xs text-slate-400">
              Wattage × Quantity × Hours ÷ 1000
            </p>

            {selectedAppliance && (
              <p className="mt-2 text-xs text-slate-400">
                {selectedAppliance.wattage} W ×{' '}
                {selectedAppliance.quantity} ×{' '}
                {hoursUsed || 0} hours
              </p>
            )}
          </div>

          {/* Save Button */}
          <button
            type="submit"
            disabled={saving || !selectedId || !selectedAppliance}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <Save size={18} />
            {saving ? 'Saving Usage...' : 'Save Usage'}
          </button>

        </form>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-4 text-red-500">
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}

      {/* Success */}
      {success && (
        <div className="rounded-lg bg-emerald-500/10 p-4 text-emerald-500">
          {success}
        </div>
      )}

      {/* Usage History */}
      {!loading && selectedId && (
        <div className={`rounded-xl border p-6 ${cardStyle}`}>

          <div className="mb-5 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <History size={20} className="text-emerald-500" />
              Usage History
            </h3>

            {historyLoading && (
              <RefreshCw
                size={17}
                className="animate-spin text-slate-400"
              />
            )}
          </div>

          {!historyLoading && history.length === 0 && (
            <p className="py-5 text-center text-sm text-slate-400">
              No usage records available for this appliance.
            </p>
          )}

          {history.length > 0 && (
            <div className="space-y-3">
              {history.map((record) => (
                <div
                  key={record.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-500/20 p-4"
                >
                  <div>
                    <p className="font-medium">
                      {record.usage_date}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {record.hours_used} hours used
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-bold text-emerald-500">
                      {Number(record.estimated_units).toFixed(3)} kWh
                    </p>

                    <p className="text-xs text-slate-400">
                      Estimated consumption
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {history.length > 0 && (
            <div className="mt-5 border-t border-slate-500/20 pt-4">
              <p className="text-sm text-slate-400">
                Total recorded consumption
              </p>

              <p className="mt-1 text-2xl font-bold text-emerald-500">
                {history.reduce(
                  (total, record) =>
                    total + Number(record.estimated_units),
                  0
                ).toFixed(3)} kWh
              </p>
            </div>
          )}

        </div>
      )}

    </section>
  )
}

export default UsageTracker
