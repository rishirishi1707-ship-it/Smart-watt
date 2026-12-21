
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
  IndianRupee,
  Settings2,
} from 'lucide-react'

import { apiFetch } from '../api'

function getTodayDate() {
  const today = new Date()
  const offset = today.getTimezoneOffset()

  return new Date(today.getTime() - offset * 60000)
    .toISOString()
    .split('T')[0]
}

export default function MeterReading({ darkMode = true }) {
  const [meters, setMeters] = useState([])
  const [tariffPlans, setTariffPlans] = useState([])

  const [selectedMeter, setSelectedMeter] = useState('')
  const [meterName, setMeterName] = useState('')
  const [meterNumber, setMeterNumber] = useState('')
  const [newMeterTariff, setNewMeterTariff] = useState('')

  const [assignedTariff, setAssignedTariff] = useState('')
  const [updatingTariff, setUpdatingTariff] = useState(false)

  const [readingValue, setReadingValue] = useState('')
  const [readingDate, setReadingDate] = useState(getTodayDate())
  const [readings, setReadings] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [addingMeter, setAddingMeter] = useState(false)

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

  // Fetch available tariff plans.
  const fetchTariffs = async () => {
    const response = await apiFetch('/api/tariffs')
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to load tariff plans')
    }

    const plans = (data.tariffs || []).filter(
      (plan) => plan.is_active && Array.isArray(plan.slabs) && plan.slabs.length > 0
    )

    setTariffPlans(plans)

    return plans
  }

  // Fetch meters belonging to the authenticated user.
  const fetchMeters = async (preferredMeterId = null) => {
    const response = await apiFetch('/api/meters')
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to load meters')
    }

    const meterList = data.meters || []

    setMeters(meterList)

    if (preferredMeterId) {
      setSelectedMeter(String(preferredMeterId))
    } else {
      setSelectedMeter((current) => {
        const existingMeter = meterList.find(
          (meter) => String(meter.id) === current
        )

        return existingMeter
          ? current
          : meterList.length > 0
            ? String(meterList[0].id)
            : ''
      })
    }

    return meterList
  }

  // Fetch readings for the selected meter.
  const fetchReadings = async (meterId) => {
    if (!meterId) {
      setReadings([])
      return
    }

    try {
      const response = await apiFetch(
        `/api/meters/${meterId}/readings`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to load reading history'
        )
      }

      const sortedReadings = [...(data.readings || [])].sort(
        (a, b) => a.reading_date.localeCompare(b.reading_date)
      )

      setReadings(sortedReadings)
    } catch (err) {
      setError(err.message)
    }
  }

  // Load meters and tariff plans.
  useEffect(() => {
    const loadData = async () => {
      try {
        await Promise.all([
          fetchMeters(),
          fetchTariffs(),
        ])
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  // Load history whenever selected meter changes.
  useEffect(() => {
    if (selectedMeter) {
      fetchReadings(selectedMeter)
    } else {
      setReadings([])
    }

    const meter = meters.find(
      (item) => String(item.id) === selectedMeter
    )

    setAssignedTariff(
      meter?.tariff_plan_id
        ? String(meter.tariff_plan_id)
        : ''
    )
  }, [selectedMeter, meters])

  // Add a new electricity meter.
  const handleAddMeter = async (e) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    const name = meterName.trim()
    const number = meterNumber.trim()

    if (!name || !number) {
      setError('Please enter both meter name and meter number.')
      return
    }

    try {
      setAddingMeter(true)

      const response = await apiFetch('/api/meters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          meter_name: name,
          meter_number: number,
          tariff_plan_id: newMeterTariff
            ? Number(newMeterTariff)
            : null,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to add meter'
        )
      }

      await fetchMeters(data.meter_id)

      setMeterName('')
      setMeterNumber('')
      setNewMeterTariff('')

      setSuccess(
        data.tariff_plan_name
          ? `Meter added successfully with tariff: ${data.tariff_plan_name}.`
          : 'Meter added successfully! Assign a tariff plan when one is available.'
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setAddingMeter(false)
    }
  }

  // Assign, change or remove the tariff on an existing meter.
  const handleUpdateTariff = async () => {
    if (!selectedMeter) {
      setError('Please select a meter.')
      return
    }

    setError('')
    setSuccess('')

    try {
      setUpdatingTariff(true)

      const response = await apiFetch(
        `/api/meters/${selectedMeter}/tariff`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            tariff_plan_id: assignedTariff
              ? Number(assignedTariff)
              : null,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to update meter tariff'
        )
      }

      await fetchMeters(selectedMeter)

      setSuccess(data.message || 'Meter tariff updated successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setUpdatingTariff(false)
    }
  }

  const latestReading = readings.length
    ? readings[readings.length - 1]
    : null

  // Find readings immediately before and after selected date.
  const previousReading = readings
    .filter((item) => item.reading_date < readingDate)
    .at(-1)

  const nextReading = readings.find(
    (item) => item.reading_date > readingDate
  )

  const readingOnSelectedDate = readings.find(
    (item) => item.reading_date === readingDate
  )

  // Save a new meter reading.
  const handleSubmit = async (e) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    if (!selectedMeter) {
      setError('Please select a meter.')
      return
    }

    const value = Number(readingValue)

    if (
      readingValue.trim() === '' ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      setError('Enter a valid non-negative meter reading.')
      return
    }

    if (!readingDate || readingDate > getTodayDate()) {
      setError('Select a valid reading date (not in the future).')
      return
    }

    if (readingOnSelectedDate) {
      setError('A meter reading already exists for this date.')
      return
    }

    if (
      previousReading &&
      value < Number(previousReading.reading_value)
    ) {
      setError(
        `Reading cannot be lower than the previous reading (${previousReading.reading_value} kWh).`
      )
      return
    }

    if (
      nextReading &&
      value > Number(nextReading.reading_value)
    ) {
      setError(
        `Reading cannot be higher than the next reading (${nextReading.reading_value} kWh).`
      )
      return
    }

    try {
      setSaving(true)

      const response = await apiFetch(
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
        throw new Error(
          data.error || 'Unable to save meter reading'
        )
      }

      setSuccess(
        data.consumed_units === null
          ? 'First meter reading saved successfully. It will be used as your baseline.'
          : `Reading saved! Consumption since previous reading: ${Number(data.consumed_units).toFixed(3)} kWh`
      )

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

  const selectedMeterDetails = meters.find(
    (meter) => String(meter.id) === selectedMeter
  )

  const selectedTariffDetails = tariffPlans.find(
    (plan) => String(plan.id) === assignedTariff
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

      {/* Page Heading */}
      <div>
        <h2 className="text-2xl font-bold">
          Electricity Meter Readings
        </h2>

        <p className={`mt-1 ${muted}`}>
          Manage your electricity meters and track actual consumption.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 flex gap-2">
          <AlertCircle size={20} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-500 flex gap-2">
          <CheckCircle size={20} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Add Meter Section */}
      <div className={`p-6 rounded-2xl border ${card}`}>
        <div className="flex items-center gap-2 mb-5">
          <Plus className="text-blue-500" />

          <div>
            <h3 className="text-lg font-semibold">
              Add Electricity Meter
            </h3>

            <p className={`text-sm mt-1 ${muted}`}>
              Register a new meter to start tracking its consumption.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddMeter} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm mb-2">
                Meter Name
              </label>

              <input
                type="text"
                value={meterName}
                onChange={(e) => setMeterName(e.target.value)}
                placeholder="Example: Home Meter"
                maxLength={100}
                className={`w-full p-3 rounded-xl border outline-none ${input}`}
                required
              />
            </div>

            <div>
              <label className="block text-sm mb-2">
                Meter Number
              </label>

              <input
                type="text"
                value={meterNumber}
                onChange={(e) => setMeterNumber(e.target.value)}
                placeholder="Enter your actual meter number"
                maxLength={50}
                className={`w-full p-3 rounded-xl border outline-none ${input}`}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm mb-2">
              Electricity Tariff Plan
            </label>

            <select
              value={newMeterTariff}
              onChange={(e) => setNewMeterTariff(e.target.value)}
              className={`w-full p-3 rounded-xl border outline-none ${input}`}
            >
              <option value="">
                No tariff assigned
              </option>

              {tariffPlans.map((plan) => (
                <option
                  key={plan.id}
                  value={plan.id}
                  className={isDark ? 'bg-slate-900' : 'bg-white'}
                >
                  {plan.plan_name} ({plan.region || 'General'})
                </option>
              ))}
            </select>

            {tariffPlans.length === 0 && (
              <p className={`text-xs mt-2 ${muted}`}>
                No active tariff plans are available yet. You can add
                your meter now and assign a tariff after creating a plan
                in Tariff Management.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={addingMeter}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
          >
            <Plus size={18} />
            {addingMeter ? 'Adding Meter...' : 'Add Meter'}
          </button>
        </form>
      </div>

      {/* No Meter Message */}
      {meters.length === 0 ? (
        <div className={`p-6 rounded-2xl border ${card}`}>
          <Gauge size={32} className="mb-3 text-blue-500" />

          <h3 className="text-lg font-semibold">
            No meters registered yet
          </h3>

          <p className={`mt-2 ${muted}`}>
            Add your first electricity meter using the form above.
            You can record readings after adding it.
          </p>
        </div>
      ) : (
        <>
          {/* Meter Selection */}
          <div className={`p-5 rounded-2xl border ${card}`}>
            <label className="block text-sm font-medium mb-2">
              Select Electricity Meter
            </label>

            <select
              value={selectedMeter}
              onChange={(e) => {
                setSelectedMeter(e.target.value)
                setError('')
                setSuccess('')
                setReadingValue('')
              }}
              className={`w-full p-3 rounded-xl border outline-none ${input}`}
            >
              {meters.map((meter) => (
                <option
                  key={meter.id}
                  value={meter.id}
                  className={
                    isDark
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-900'
                  }
                >
                  {meter.meter_name} ({meter.meter_number})
                </option>
              ))}
            </select>

            {selectedMeterDetails && (
              <p className={`text-xs mt-2 ${muted}`}>
                Tracking: {selectedMeterDetails.meter_name}
              </p>
            )}
          </div>

          {/* Tariff Assignment */}
          <div className={`p-6 rounded-2xl border ${card}`}>
            <div className="flex items-center gap-2 mb-4">
              <Settings2 className="text-blue-500" />

              <h3 className="text-lg font-semibold">
                Meter Tariff Settings
              </h3>
            </div>

            <div className="mb-4">
              <label className="block text-sm mb-2">
                Assigned Electricity Tariff
              </label>

              <select
                value={assignedTariff}
                onChange={(e) => setAssignedTariff(e.target.value)}
                className={`w-full p-3 rounded-xl border outline-none ${input}`}
              >
                <option value="">
                  No tariff assigned
                </option>

                {tariffPlans.map((plan) => (
                  <option
                    key={plan.id}
                    value={plan.id}
                    className={isDark ? 'bg-slate-900' : 'bg-white'}
                  >
                    {plan.plan_name} ({plan.region || 'General'})
                  </option>
                ))}
              </select>
            </div>

            {selectedTariffDetails ? (
              <div className={`p-4 rounded-xl mb-4 ${
                isDark ? 'bg-blue-500/10' : 'bg-blue-50'
              }`}>
                <p className="font-semibold flex items-center gap-2">
                  <IndianRupee size={16} />
                  {selectedTariffDetails.plan_name}
                </p>

                <p className={`text-sm mt-1 ${muted}`}>
                  Region: {selectedTariffDetails.region || 'Not specified'}
                  {' · '}
                  Currency: {selectedTariffDetails.currency}
                </p>

                <p className={`text-xs mt-2 ${muted}`}>
                  {selectedTariffDetails.slabs.length} tariff slab(s) configured
                </p>
              </div>
            ) : (
              <p className={`text-sm mb-4 ${muted}`}>
                No active tariff is currently assigned. A tariff is
                required before calculating an electricity bill.
              </p>
            )}

            {tariffPlans.length === 0 && (
              <p className={`text-xs mb-4 ${muted}`}>
                No tariff plans are currently available. Create a plan
                using Tariff Management before assigning one here.
              </p>
            )}

            <button
              type="button"
              onClick={handleUpdateTariff}
              disabled={updatingTariff}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              <Settings2 size={18} />
              {updatingTariff ? 'Updating...' : 'Update Meter Tariff'}
            </button>
          </div>

          {/* Add Meter Reading */}
          <div className={`p-6 rounded-2xl border ${card}`}>
            <div className="flex items-center gap-2 mb-5">
              <Plus className="text-blue-500" />

              <h3 className="text-lg font-semibold">
                Add Meter Reading
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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
                    onChange={(e) => {
                      setReadingDate(e.target.value)
                      setError('')
                      setSuccess('')
                    }}
                    className={`w-full p-3 rounded-xl border outline-none ${input}`}
                    required
                  />
                </div>
              </div>

              {previousReading || nextReading ? (
                <div className={`p-4 rounded-xl ${
                  isDark ? 'bg-blue-500/10' : 'bg-blue-50'
                }`}>
                  <p className={`text-sm ${muted}`}>
                    Chronological validation
                  </p>

                  {previousReading && (
                    <p className="text-sm mt-2">
                      Previous:{' '}
                      <strong>
                        {Number(previousReading.reading_value).toFixed(3)} kWh
                      </strong>

                      <span className={muted}>
                        {' '}({previousReading.reading_date})
                      </span>
                    </p>
                  )}

                  {nextReading && (
                    <p className="text-sm mt-1">
                      Next:{' '}
                      <strong>
                        {Number(nextReading.reading_value).toFixed(3)} kWh
                      </strong>

                      <span className={muted}>
                        {' '}({nextReading.reading_date})
                      </span>
                    </p>
                  )}

                  <p className={`text-xs mt-2 ${muted}`}>
                    The new reading must fit between these values.
                  </p>
                </div>
              ) : latestReading ? (
                <div className={`p-4 rounded-xl ${
                  isDark ? 'bg-blue-500/10' : 'bg-blue-50'
                }`}>
                  <p className={`text-sm ${muted}`}>
                    Latest saved reading
                  </p>

                  <p className="text-xl font-bold">
                    {Number(latestReading.reading_value).toFixed(3)} kWh
                  </p>

                  <p className={`text-xs mt-1 ${muted}`}>
                    Recorded on {latestReading.reading_date}
                  </p>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={saving || !selectedMeter}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
              >
                <Zap size={18} />
                {saving ? 'Saving...' : 'Save Meter Reading'}
              </button>
            </form>
          </div>

          {/* Summary Cards */}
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

          {/* Reading History */}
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
                className={`p-2 rounded-lg ${
                  isDark ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
                }`}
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
              <div className="w-full overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[560px] text-sm text-left">
                  <thead className={muted}>
                    <tr className="border-b border-gray-500/20">
                      <th className="py-3 pr-4 whitespace-nowrap">Date</th>
                      <th className="py-3 pr-4 whitespace-nowrap">Meter Reading</th>
                      <th className="py-3 whitespace-nowrap">Consumption</th>
                    </tr>
                  </thead>

                  <tbody>
                    {readings.map((reading) => (
                      <tr
                        key={reading.id}
                        className="border-b border-gray-500/10"
                      >
                        <td className="py-4 pr-4 whitespace-nowrap">
                          <span className="flex items-center gap-2 whitespace-nowrap">
                            <CalendarDays size={15} className="shrink-0" />
                            {reading.reading_date}
                          </span>
                        </td>

                        <td className="py-4 pr-4 font-semibold whitespace-nowrap">
                          {Number(reading.reading_value).toFixed(3)} kWh
                        </td>

                        <td className="py-4 whitespace-nowrap">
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
