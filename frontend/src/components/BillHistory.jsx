
import { useEffect, useState } from 'react'

import {
  Receipt,
  RefreshCw,
  IndianRupee,
  Zap,
  CalendarDays,
  AlertCircle,
} from 'lucide-react'

function BillHistory({ darkMode = true }) {
  const [meters, setMeters] = useState([])
  const [bills, setBills] = useState([])
  const [selectedMeter, setSelectedMeter] = useState('')
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())

  const [loading, setLoading] = useState(true)
  const [calculating, setCalculating] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const months = [
    'January', 'February', 'March', 'April',
    'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December',
  ]

  const card = darkMode
    ? 'rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-sm'
    : 'rounded-2xl border border-gray-200 bg-white p-5 shadow-sm'

  const muted = darkMode
    ? 'text-sm text-slate-400'
    : 'text-sm text-gray-500'

  const fieldClass = darkMode
    ? 'w-full rounded-xl border border-slate-600 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500'
    : 'w-full rounded-xl border border-gray-300 bg-white p-3 text-gray-900 outline-none focus:border-emerald-500'

  const optionClass = darkMode
    ? 'bg-slate-800 text-white'
    : 'bg-white text-gray-900'

  const fetchMeters = async () => {
    const response = await fetch('/api/meters?user_id=1')
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to load meters')
    }

    const meterList = data.meters || []
    setMeters(meterList)

    if (meterList.length > 0) {
      setSelectedMeter(String(meterList[0].id))
    }

    return meterList
  }

  const fetchBills = async (meterId) => {
    if (!meterId) {
      setBills([])
      return
    }

    const response = await fetch(
      `/api/bills/?meter_id=${meterId}`
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to load bills')
    }

    setBills(data.bills || [])
  }

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)
        setError('')

        const meterList = await fetchMeters()

        if (meterList.length > 0) {
          await fetchBills(meterList[0].id)
        } else {
          setBills([])
        }
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  const handleMeterChange = async (meterId) => {
    setSelectedMeter(meterId)
    setError('')
    setMessage('')

    try {
      setLoading(true)
      await fetchBills(meterId)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const calculateBill = async () => {
    if (!selectedMeter) {
      setError('Please select a meter first.')
      return
    }

    if (!Number.isInteger(Number(year)) || Number(year) < 2000) {
      setError('Please enter a valid billing year.')
      return
    }

    try {
      setCalculating(true)
      setError('')
      setMessage('')

      const response = await fetch('/api/bills/calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          meter_id: Number(selectedMeter),
          billing_month: Number(month),
          billing_year: Number(year),
        }),
      })

      const data = await response.json()

      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Bill calculation failed')
      }

      setMessage('Bill calculated successfully!')
      await fetchBills(selectedMeter)
    } catch (err) {
      setError(err.message)
    } finally {
      setCalculating(false)
    }
  }

  const totalUnits = bills.reduce(
    (total, bill) =>
      total + Number(bill.consumed_units || 0),
    0
  )

  const totalAmount = bills.reduce(
    (total, bill) =>
      total + Number(bill.estimated_amount || 0),
    0
  )

  const formatAmount = (amount) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(amount || 0))

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="animate-spin" />
        <span className="ml-3">Loading bill history...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">

      {/* Page Heading */}
      <div>
        <h2 className="text-2xl font-bold">
          Bill Management
        </h2>

        <p className={`mt-1 ${muted}`}>
          Calculate and review your electricity bills.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex gap-2 rounded-xl bg-red-100 p-4 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {/* Success Message */}
      {message && (
        <div className="rounded-xl bg-green-100 p-4 text-green-700 dark:bg-green-900/30 dark:text-green-300">
          {message}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">

        <div className={card}>
          <div className="flex items-center justify-between">
            <p className={muted}>Total Bills</p>
            <Receipt className="text-blue-500" />
          </div>

          <h3 className="mt-3 text-2xl font-bold">
            {bills.length}
          </h3>
        </div>

        <div className={card}>
          <div className="flex items-center justify-between">
            <p className={muted}>Total Consumption</p>
            <Zap className="text-yellow-500" />
          </div>

          <h3 className="mt-3 text-2xl font-bold">
            {totalUnits.toFixed(2)} kWh
          </h3>
        </div>

        <div className={card}>
          <div className="flex items-center justify-between">
            <p className={muted}>Total Estimated Amount</p>
            <IndianRupee className="text-green-500" />
          </div>

          <h3 className="mt-3 text-2xl font-bold">
            {formatAmount(totalAmount)}
          </h3>
        </div>

      </div>

      {/* Calculate Monthly Bill */}
      <div className={card}>
        <h3 className="mb-4 text-lg font-semibold">
          Calculate Monthly Bill
        </h3>

        <div className="grid gap-4 md:grid-cols-3">

          {/* Meter Selection */}
          <div>
            <label className={`mb-2 block ${muted}`}>
              Select Meter
            </label>

            <select
              value={selectedMeter}
              onChange={(e) => handleMeterChange(e.target.value)}
              className={fieldClass}
              disabled={meters.length === 0}
            >
              {meters.map((meter) => (
                <option
                  key={meter.id}
                  value={meter.id}
                  className={optionClass}
                >
                  {meter.meter_name}
                </option>
              ))}
            </select>
          </div>

          {/* Month Selection */}
          <div>
            <label className={`mb-2 block ${muted}`}>
              Billing Month
            </label>

            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className={fieldClass}
            >
              {months.map((name, index) => (
                <option
                  key={name}
                  value={index + 1}
                  className={optionClass}
                >
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Year Selection */}
          <div>
            <label className={`mb-2 block ${muted}`}>
              Billing Year
            </label>

            <input
              type="number"
              min="2000"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className={fieldClass}
            />
          </div>

        </div>

        {/* Calculate Button */}
        <button
          onClick={calculateBill}
          disabled={calculating || !selectedMeter}
          className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={calculating ? 'animate-spin' : ''}
          />

          {calculating ? 'Calculating...' : 'Calculate Bill'}
        </button>
      </div>

      {/* Bill History Table */}
      <div className={card}>

        <div className="mb-5 flex items-center gap-2">
          <CalendarDays className="text-blue-500" />

          <h3 className="text-lg font-semibold">
            Bill History
          </h3>
        </div>

        {bills.length === 0 ? (
          <p className={muted}>
            No bills available for this meter yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left">

              <thead>
                <tr
                  className={`border-b text-sm ${
                    darkMode
                      ? 'border-slate-700'
                      : 'border-gray-200'
                  }`}
                >
                  <th className="px-3 py-3">Billing Month</th>
                  <th className="px-3 py-3">Units</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>

              <tbody>
                {bills.map((bill) => (
                  <tr
                    key={bill.id}
                    className={`border-b ${
                      darkMode
                        ? 'border-slate-700'
                        : 'border-gray-100'
                    }`}
                  >
                    <td className="px-3 py-4 font-medium">
                      {months[Number(bill.billing_month) - 1]}{' '}
                      {bill.billing_year}
                    </td>

                    <td className="px-3 py-4">
                      {Number(bill.consumed_units).toFixed(2)} kWh
                    </td>

                    <td className="px-3 py-4 font-semibold">
                      {formatAmount(bill.estimated_amount)}
                    </td>

                    <td className="px-3 py-4">
                      <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                        {bill.status || 'estimated'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

      </div>

    </div>
  )
}

export default BillHistory
