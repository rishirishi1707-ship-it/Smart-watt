
import { useEffect, useState } from 'react'
import {
  Gauge,
  Plus,
  History,
  Zap,
  CalendarDays,
  RefreshCw,
  AlertCircle,
  CheckCircle,
} from 'lucide-react'

function getTodayDate() {
  const today = new Date()
  const offset = today.getTimezoneOffset()
  return new Date(today.getTime() - offset * 60000)
    .toISOString()
    .split('T')[0]
}

export default function MeterReading({ darkMode = true }) {
  const [meters, setMeters] = useState([])
  const [selectedMeter, setSelectedMeter] = useState('')
  const [readingValue, setReadingValue] = useState('')
  const [readingDate, setReadingDate] = useState(getTodayDate())
  const [readings, setReadings] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const isDark = darkMode

  const card = isDark
    ? 'bg-[#151b2b] border-gray-800 text-white'
    : 'bg-white border-gray-200 text-gray-900'

  const input = isDark
    ? 'bg-[#0d1321] border-gray-700 text-white'
    : 'bg-gray-50 border-gray-300 text-gray-900'

  const muted = isDark ? 'text-gray-400' : 'text-gray-500'

  const fetchMeters = async () => {
    try {
      setLoading(true)

      const response = await fetch('/api/meters?user_id=1')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load meters')
      }

      setMeters(data.meters || [])

      if (data.meters?.length > 0) {
        setSelectedMeter((current) =>
          current || String(data.meters[0].id)
        )
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const fetchReadings = async (meterId) => {
    if (!meterId) {
      setReadings([])
      return
    }

    try {
      const response = await fetch(
        `/api/meters/${meterId}/readings`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load reading history')
      }

      setReadings(data.readings || [])
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    fetchMeters()
  }, [])

  useEffect(() => {
    if (selectedMeter) {
      fetchReadings(selectedMeter)
    } else {
      setReadings([])
    }
  }, [selectedMeter])

  const latestReading = readings.length
    ? readings[readings.length - 1]
    : null

  const handleSubmit = async (e) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!selectedMeter) {
      setError('Please select a meter.')
      return
    }

    const value = Number(readingValue)

    if (!readingValue || !Number.isFinite(value) || value < 0) {
      setError('Enter a valid non-negative meter reading.')
      return
    }

    if (!readingDate || readingDate > getTodayDate()) {
      setError('Select a valid reading date (not in the future).')
      return
    }

    if (latestReading) {
      if (readingDate <= latestReading.reading_date) {
        setError('Reading date must be later than the latest saved reading.')
        return
      }

      if (value < latestReading.reading_value) {
        setError('New reading cannot be lower than the previous reading.')
        return
      }
    }

    try {
      setSaving(true)

      const response = await fetch(
        `/api/meters/${selectedMeter}/readings`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            reading_value: value,
            reading_date: readingDate,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to save meter reading')
      }

      if (data.consumed_units === null) {
        setSuccess('First meter reading saved successfully. It will be used as your baseline.')
      } else {
        setSuccess(
          `Reading saved! Consumption since previous reading: ${Number(data.consumed_units).toFixed(3)} kWh`
        )
      }

      setReadingValue('')
      await fetchReadings(selectedMeter)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const totalConsumption = readings.reduce(
    (sum, item) => sum + (Number(item.consumed_units) || 0),
    0
  )

  if (loading) {
    return (
      <div className={`p-8 rounded-2xl border ${card}`}>
        Loading meter information...
      </div>
    )
  }

  return (
    <div className="space-y-6">

      <div>
        <h2 className="text-2xl font-bold">Electricity Meter Readings</h2>
        <p className={`mt-1 ${muted}`}>
          Record your actual electricity meter readings and track consumption.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 flex gap-2">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-500 flex gap-2">
          <CheckCircle size={20} />
          {success}
        </div>
      )}

      {meters.length === 0 ? (
        <div className={`p-6 rounded-2xl border ${card}`}>
          <Gauge size={32} className="mb-3 text-blue-500" />
          <h3 className="text-lg font-semibold">No meters found</h3>
          <p className={`mt-2 ${muted}`}>
            Add a meter before recording electricity readings.
          </p>
        </div>
      ) : (
        <>
          <div className={`p-6 rounded-2xl border ${card}`}>
            <div className="flex items-center gap-2 mb-5">
              <Plus className="text-blue-500" />
              <h3 className="text-lg font-semibold">Add Meter Reading</h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">

              <div>
                <label className="block text-sm mb-2">
                  Select Meter
                </label>

                <select
                  value={selectedMeter}
                  onChange={(e) => setSelectedMeter(e.target.value)}
                  className={`w-full p-3 rounded-xl border outline-none ${input}`}
                >
                  {meters.map((meter) => (
                    <option key={meter.id} value={meter.id}>
                      {meter.meter_name} ({meter.meter_number})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>
                  <label className="block text-sm mb-2">
                    Current Meter Reading (kWh)
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={readingValue}
                    onChange={(e) => setReadingValue(e.target.value)}
                    placeholder="Enter meter reading"
                    className={`w-full p-3 rounded-xl border outline-none ${input}`}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm mb-2">
                    Reading Date
                  </label>

                  <input
                    type="date"
                    max={getTodayDate()}
                    value={readingDate}
                    onChange={(e) => setReadingDate(e.target.value)}
                    className={`w-full p-3 rounded-xl border outline-none ${input}`}
                    required
                  />
                </div>

              </div>

              {latestReading && (
                <div className={`p-4 rounded-xl ${isDark ? 'bg-blue-500/10' : 'bg-blue-50'}`}>
                  <p className={`text-sm ${muted}`}>
                    Previous meter reading
                  </p>
                  <p className="text-xl font-bold">
                    {Number(latestReading.reading_value).toFixed(3)} kWh
                  </p>
                  <p className={`text-xs mt-1 ${muted}`}>
                    Recorded on {latestReading.reading_date}
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
              >
                <Zap size={18} />
                {saving ? 'Saving...' : 'Save Meter Reading'}
              </button>

            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            <div className={`p-5 rounded-2xl border ${card}`}>
              <div className="flex items-center gap-2 mb-2">
                <Gauge className="text-blue-500" />
                <span className={muted}>Latest Reading</span>
              </div>

              <p className="text-2xl font-bold">
                {latestReading
                  ? `${Number(latestReading.reading_value).toFixed(3)} kWh`
                  : 'No readings yet'}
              </p>
            </div>

            <div className={`p-5 rounded-2xl border ${card}`}>
              <div className="flex items-center gap-2 mb-2">
                <Zap className="text-yellow-500" />
                <span className={muted}>Recorded Consumption</span>
              </div>

              <p className="text-2xl font-bold">
                {totalConsumption.toFixed(3)} kWh
              </p>
            </div>

          </div>

          <div className={`p-6 rounded-2xl border ${card}`}>
            <div className="flex justify-between items-center mb-5">
              <div className="flex items-center gap-2">
                <History className="text-blue-500" />
                <h3 className="text-lg font-semibold">
                  Meter Reading History
                </h3>
              </div>

              <button
                type="button"
                onClick={() => fetchReadings(selectedMeter)}
                className={`p-2 rounded-lg ${isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'}`}
                title="Refresh history"
              >
                <RefreshCw size={18} />
              </button>
            </div>

            {readings.length === 0 ? (
              <p className={muted}>
                No readings recorded yet. Add your first reading above.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className={muted}>
                    <tr className="border-b border-gray-500/20">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Meter Reading</th>
                      <th className="py-3">Consumption</th>
                    </tr>
                  </thead>

                  <tbody>
                    {readings.map((reading) => (
                      <tr
                        key={reading.id}
                        className="border-b border-gray-500/10"
                      >
                        <td className="py-4 pr-4">
                          <span className="flex items-center gap-2">
                            <CalendarDays size={15} />
                            {reading.reading_date}
                          </span>
                        </td>

                        <td className="py-4 pr-4 font-semibold">
                          {Number(reading.reading_value).toFixed(3)} kWh
                        </td>

                        <td className="py-4">
                          {reading.consumed_units === null
                            ? 'Baseline'
                            : `${Number(reading.consumed_units).toFixed(3)} kWh`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

    </div>
  )
}
