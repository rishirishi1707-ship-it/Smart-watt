
import { useEffect, useState } from 'react'
import { apiFetch } from '../api'

import {
  Receipt,
  RefreshCw,
  Coins,
  Zap,
  CalendarDays,
  AlertCircle,
  Eye,
  X,
  CheckCircle,
  Gauge,
  Calculator,
} from 'lucide-react'

function BillHistory({ darkMode = true }) {
  const [meters, setMeters] = useState([])
  const [bills, setBills] = useState([])
  const [selectedMeter, setSelectedMeter] = useState('')
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())

  const [loading, setLoading] = useState(true)
  const [calculating, setCalculating] = useState(false)
  const [viewingBillId, setViewingBillId] = useState(null)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [selectedBillDetails, setSelectedBillDetails] = useState(null)

  const [meterReadings, setMeterReadings] = useState([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')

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

  // Use the currency saved with the bill's tariff snapshot.
  // Older bills without a saved currency fall back to INR.
  const getCurrency = (currency) => {
    const code = String(currency || 'INR').toUpperCase()

    return /^[A-Z]{3}$/.test(code) ? code : 'INR'
  }

  const formatAmount = (amount, currency = 'INR') => {
    const currencyCode = getCurrency(currency)

    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currencyCode,
        maximumFractionDigits: 2,
      }).format(Number(amount || 0))
    } catch {
      return `${currencyCode} ${Number(amount || 0).toFixed(2)}`
    }
  }

  const formatDate = (dateValue) => {
    if (!dateValue) return '—'

    return new Date(`${dateValue}T00:00:00`).toLocaleDateString(
      'en-IN',
      {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }
    )
  }

  const fetchMeters = async () => {
    const response = await apiFetch('/api/meters')
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Unable to load meters')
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

    const response = await apiFetch(`/api/bills/?meter_id=${meterId}`)
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Unable to load bills')
    }

    setBills(data.bills || [])
  }

  const fetchMeterReadings = async (meterId) => {
    if (!meterId) {
      setMeterReadings([])
      return
    }

    try {
      setPreviewLoading(true)
      setPreviewError('')

      const response = await apiFetch(
        `/api/meters/${meterId}/readings`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || data.error || 'Unable to load meter readings'
        )
      }

      const readings = (data.readings || []).sort(
        (a, b) =>
          a.reading_date.localeCompare(b.reading_date)
      )

      setMeterReadings(readings)
    } catch (err) {
      setMeterReadings([])
      setPreviewError(err.message)
    } finally {
      setPreviewLoading(false)
    }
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

  useEffect(() => {
    if (selectedMeter) {
      fetchMeterReadings(selectedMeter)
    } else {
      setMeterReadings([])
    }
  }, [selectedMeter])

  const getReadingPreview = () => {
    if (!meterReadings.length) {
      return {
        opening: null,
        closing: null,
        units: null,
      }
    }

    const billingYear = Number(year)
    const billingMonth = Number(month)

    if (
      !Number.isInteger(billingYear) ||
      billingYear < 2000 ||
      billingYear > 9998 ||
      !Number.isInteger(billingMonth) ||
      billingMonth < 1 ||
      billingMonth > 12
    ) {
      return {
        opening: null,
        closing: null,
        units: null,
      }
    }

    const monthStart =
      `${billingYear}-${String(billingMonth).padStart(2, '0')}-01`

    const nextMonthDate = new Date(
      billingYear,
      billingMonth,
      1
    )

    const nextMonthStart = [
      nextMonthDate.getFullYear(),
      String(nextMonthDate.getMonth() + 1).padStart(2, '0'),
      '01',
    ].join('-')

    const openingCandidates = meterReadings.filter(
      (reading) => reading.reading_date <= monthStart
    )

    const closingCandidates = meterReadings.filter(
      (reading) => reading.reading_date < nextMonthStart
    )

    const opening = openingCandidates.length
      ? openingCandidates[openingCandidates.length - 1]
      : null

    const closing = closingCandidates.length
      ? closingCandidates[closingCandidates.length - 1]
      : null

    if (!opening || !closing || opening.id === closing.id) {
      return {
        opening,
        closing,
        units: null,
      }
    }

    const units =
      Number(closing.reading_value) -
      Number(opening.reading_value)

    if (!Number.isFinite(units) || units < 0) {
      return {
        opening,
        closing,
        units: null,
      }
    }

    return {
      opening,
      closing,
      units,
    }
  }

  const readingPreview = getReadingPreview()

  const handleMeterChange = async (meterId) => {
    setSelectedMeter(meterId)
    setError('')
    setMessage('')
    setSelectedBillDetails(null)
    setMeterReadings([])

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

    if (
      !Number.isInteger(Number(year)) ||
      Number(year) < 2000 ||
      Number(year) > 9998
    ) {
      setError('Please enter a valid billing year.')
      return
    }

    if (previewLoading) {
      setError('Please wait while meter readings are loading.')
      return
    }

    if (previewError) {
      setError('Unable to verify meter readings. Please refresh and try again.')
      return
    }

    if (
      !readingPreview.opening ||
      !readingPreview.closing ||
      readingPreview.units === null
    ) {
      setError(
        'Two valid meter readings are required for this billing month. Please add the missing reading in Meter Reading.'
      )
      return
    }

    try {
      setCalculating(true)
      setError('')
      setMessage('')
      setSelectedBillDetails(null)

      const response = await apiFetch('/api/bills/calculate', {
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
        throw new Error(data.message || data.error || 'Bill calculation failed')
      }

      setMessage('Bill calculated successfully!')
      setSelectedBillDetails(data.bill)

      await fetchBills(selectedMeter)
    } catch (err) {
      setError(err.message)
    } finally {
      setCalculating(false)
    }
  }

  const viewBillDetails = async (bill) => {
    try {
      setViewingBillId(bill.id)
      setError('')
      setSelectedBillDetails(null)

      const response = await apiFetch(
        `/api/bills/${bill.id}/details`
      )

      const data = await response.json()

      if (!response.ok || data.status !== 'success') {
        throw new Error(
          data.message || data.error || 'Unable to load bill details'
        )
      }

      setSelectedBillDetails(data.bill)
    } catch (err) {
      setError(err.message)
    } finally {
      setViewingBillId(null)
    }
  }

  const closeBillDetails = () => {
    setSelectedBillDetails(null)
  }

  const totalUnits = bills.reduce(
    (total, bill) =>
      total + Number(bill.consumed_units || 0),
    0
  )

  // Only add amounts when all bills use the same currency.
  const billCurrencies = [
    ...new Set(
      bills.map((bill) => getCurrency(bill.currency))
    ),
  ]

  const hasMultipleCurrencies = billCurrencies.length > 1

  const totalAmount = bills.reduce(
    (total, bill) =>
      total + Number(bill.estimated_amount || 0),
    0
  )

  const totalAmountCurrency = billCurrencies[0] || 'INR'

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

      <div>
        <h2 className="text-2xl font-bold">
          Bill Management
        </h2>

        <p className={`mt-1 ${muted}`}>
          Calculate, review and inspect your electricity bills.
        </p>
      </div>

      {error && (
        <div className="flex gap-2 rounded-xl bg-red-100 p-4 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div className="flex items-center gap-2 rounded-xl bg-green-100 p-4 text-green-700 dark:bg-green-900/30 dark:text-green-300">
          <CheckCircle size={20} />
          {message}
        </div>
      )}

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
            <Coins className="text-green-500" />
          </div>

          <h3 className="mt-3 text-2xl font-bold">
            {hasMultipleCurrencies
              ? 'Multiple currencies'
              : formatAmount(totalAmount, totalAmountCurrency)}
          </h3>

          {hasMultipleCurrencies && (
            <p className={`mt-2 ${muted}`}>
              Bills use different currencies. Amounts are not combined.
            </p>
          )}
        </div>

      </div>

      <div className={card}>
        <h3 className="mb-2 text-lg font-semibold">
          Calculate Monthly Bill
        </h3>

        <p className={`mb-4 ${muted}`}>
          Meter readings are automatically selected from your Meter Reading History.
        </p>

        <div className="grid gap-4 md:grid-cols-3">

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
              {meters.length === 0 && (
                <option value="">No meters available</option>
              )}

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

          <div>
            <label className={`mb-2 block ${muted}`}>
              Billing Month
            </label>

            <select
              value={month}
              onChange={(e) => {
                setMonth(Number(e.target.value))
                setError('')
                setMessage('')
                setSelectedBillDetails(null)
              }}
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

          <div>
            <label className={`mb-2 block ${muted}`}>
              Billing Year
            </label>

            <input
              type="number"
              min="2000"
              max="9998"
              value={year}
              onChange={(e) => {
                setYear(e.target.value)
                setError('')
                setMessage('')
                setSelectedBillDetails(null)
              }}
              className={fieldClass}
            />
          </div>

        </div>

        <div className="mt-5">

          <h4 className="mb-3 flex items-center gap-2 font-semibold">
            <Gauge size={18} className="text-blue-500" />
            Automatic Meter Reading Preview
          </h4>

          {previewLoading ? (
            <div className={`rounded-xl border p-4 ${
              darkMode
                ? 'border-slate-700 bg-slate-900'
                : 'border-gray-200 bg-gray-50'
            }`}>
              <div className="flex items-center gap-2">
                <RefreshCw size={18} className="animate-spin" />
                Loading meter readings...
              </div>
            </div>
          ) : previewError ? (
            <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {previewError}
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">

                <div className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900'
                    : 'border-gray-200 bg-gray-50'
                }`}>
                  <p className={muted}>Opening Reading</p>

                  <p className="mt-2 text-2xl font-bold">
                    {readingPreview.opening
                      ? `${Number(readingPreview.opening.reading_value).toLocaleString('en-IN')} kWh`
                      : 'Not available'}
                  </p>

                  <p className={`mt-1 ${muted}`}>
                    {readingPreview.opening
                      ? formatDate(readingPreview.opening.reading_date)
                      : 'Add an opening reading'}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900'
                    : 'border-gray-200 bg-gray-50'
                }`}>
                  <p className={muted}>Closing Reading</p>

                  <p className="mt-2 text-2xl font-bold">
                    {readingPreview.closing
                      ? `${Number(readingPreview.closing.reading_value).toLocaleString('en-IN')} kWh`
                      : 'Not available'}
                  </p>

                  <p className={`mt-1 ${muted}`}>
                    {readingPreview.closing
                      ? formatDate(readingPreview.closing.reading_date)
                      : 'Add a closing reading'}
                  </p>
                </div>

              </div>

              <div className={`mt-3 rounded-xl p-4 ${
                darkMode
                  ? 'bg-emerald-900/20'
                  : 'bg-emerald-50'
              }`}>
                <div className="flex items-center justify-between gap-3">
                  <span className={muted}>
                    Estimated Monthly Consumption
                  </span>

                  <span className="text-xl font-bold text-emerald-500">
                    {readingPreview.units !== null
                      ? `${readingPreview.units.toFixed(2)} kWh`
                      : '—'}
                  </span>
                </div>
              </div>

              {!readingPreview.opening || !readingPreview.closing ||
                readingPreview.units === null ? (
                <div className="mt-3 flex gap-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>
                    Two valid readings are not available for this billing period.
                    Please add the missing reading in Meter Reading.
                  </span>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
                  <CheckCircle size={18} />
                  Meter readings detected successfully.
                </div>
              )}
            </>
          )}

        </div>

        <button
          onClick={calculateBill}
          disabled={
            calculating ||
            previewLoading ||
            !selectedMeter ||
            !readingPreview.opening ||
            !readingPreview.closing ||
            readingPreview.units === null
          }
          className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={calculating ? 'animate-spin' : ''}
          />

          {calculating ? 'Calculating...' : 'Calculate Bill'}
        </button>
      </div>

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
            <table className="w-full min-w-[720px] text-left">

              <thead>
                <tr
                  className={`border-b text-sm ${
                    darkMode
                      ? 'border-slate-700 text-slate-300'
                      : 'border-gray-200 text-gray-600'
                  }`}
                >
                  <th className="px-3 py-3">Billing Month</th>
                  <th className="px-3 py-3">Units</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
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
                      {formatAmount(
                        bill.estimated_amount,
                        bill.currency
                      )}
                    </td>

                    <td className="px-3 py-4">
                      <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                        {bill.status || 'estimated'}
                      </span>
                    </td>

                    <td className="px-3 py-4">
                      <button
                        onClick={() => viewBillDetails(bill)}
                        disabled={viewingBillId !== null}
                        className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                      >
                        {viewingBillId === bill.id ? (
                          <RefreshCw size={16} className="animate-spin" />
                        ) : (
                          <Eye size={16} />
                        )}

                        {viewingBillId === bill.id
                          ? 'Loading...'
                          : 'View Details'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

      </div>

      {selectedBillDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">

          <div
            className={`max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl ${
              darkMode
                ? 'border-slate-700 bg-slate-900 text-white'
                : 'border-gray-200 bg-white text-gray-900'
            }`}
          >

            <div className="mb-6 flex items-center justify-between">

              <div>
                <h3 className="text-xl font-bold">
                  Electricity Bill Details
                </h3>

                <p className={muted}>
                  {months[Number(selectedBillDetails.billing_month) - 1]}{' '}
                  {selectedBillDetails.billing_year}
                </p>
              </div>

              <button
                onClick={closeBillDetails}
                className={`rounded-lg p-2 ${
                  darkMode
                    ? 'hover:bg-slate-800'
                    : 'hover:bg-gray-100'
                }`}
                aria-label="Close bill details"
              >
                <X size={22} />
              </button>

            </div>

            <div className="mb-6 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white">

              <p className="text-sm text-blue-100">
                Total Estimated Bill
              </p>

              <h2 className="mt-2 text-3xl font-bold">
                {formatAmount(
                  selectedBillDetails.estimated_amount,
                  selectedBillDetails.currency
                )}
              </h2>

              <p className="mt-2 text-sm text-blue-100">
                Status: {selectedBillDetails.status}
              </p>

            </div>

            <div className="mb-6">

              <h4 className="mb-3 flex items-center gap-2 font-semibold">
                <Gauge size={18} className="text-blue-500" />
                Meter Reading Details
              </h4>

              <div className="grid gap-3 sm:grid-cols-2">

                <div className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800'
                    : 'border-gray-200 bg-gray-50'
                }`}>
                  <p className={muted}>Opening Reading</p>

                  <p className="mt-2 text-xl font-bold">
                    {selectedBillDetails.opening_reading != null
                      ? `${Number(selectedBillDetails.opening_reading).toLocaleString('en-IN')} kWh`
                      : 'Not available'}
                  </p>

                  <p className={`mt-1 ${muted}`}>
                    {formatDate(selectedBillDetails.opening_reading_date)}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800'
                    : 'border-gray-200 bg-gray-50'
                }`}>
                  <p className={muted}>Closing Reading</p>

                  <p className="mt-2 text-xl font-bold">
                    {selectedBillDetails.closing_reading != null
                      ? `${Number(selectedBillDetails.closing_reading).toLocaleString('en-IN')} kWh`
                      : 'Not available'}
                  </p>

                  <p className={`mt-1 ${muted}`}>
                    {formatDate(selectedBillDetails.closing_reading_date)}
                  </p>
                </div>

              </div>

              <div className={`mt-3 flex items-center justify-between rounded-xl p-4 ${
                darkMode
                  ? 'bg-emerald-900/20'
                  : 'bg-emerald-50'
              }`}>
                <span className={muted}>
                  Total Units Consumed
                </span>

                <span className="text-xl font-bold text-emerald-500">
                  {Number(selectedBillDetails.consumed_units).toFixed(2)} kWh
                </span>
              </div>

              {selectedBillDetails.readings_match_saved_bill === false && (
                <div className="mt-3 flex gap-2 rounded-xl bg-amber-100 p-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>
                    Current meter readings differ from the readings used
                    when this bill was saved. The saved bill amount is
                    displayed. Its tariff breakdown remains based on the
                    saved tariff snapshot when one is available.
                  </span>
                </div>
              )}

            </div>

            <div className="mb-6">

              <h4 className="mb-3 flex items-center gap-2 font-semibold">
                <Calculator size={18} className="text-blue-500" />
                Tariff Breakdown
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">

                  <thead>
                    <tr className={`border-b ${
                      darkMode
                        ? 'border-slate-700 text-slate-400'
                        : 'border-gray-200 text-gray-500'
                    }`}>
                      <th className="px-2 py-3">Slab</th>
                      <th className="px-2 py-3">Units</th>
                      <th className="px-2 py-3">Rate</th>
                      <th className="px-2 py-3">Amount</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(selectedBillDetails.breakdown || []).map((item, index) => (
                      <tr
                        key={index}
                        className={`border-b ${
                          darkMode
                            ? 'border-slate-700'
                            : 'border-gray-100'
                        }`}
                      >
                        <td className="px-2 py-3">
                          {item.from_unit} - {item.to_unit ?? 'Above'}
                        </td>

                        <td className="px-2 py-3">
                          {Number(item.units).toFixed(2)}
                        </td>

                        <td className="px-2 py-3">
                          {formatAmount(
                            item.rate_per_unit,
                            selectedBillDetails.currency
                          )}
                        </td>

                        <td className="px-2 py-3 font-semibold">
                          {formatAmount(
                            item.amount,
                            selectedBillDetails.currency
                          )}
                        </td>
                      </tr>
                    ))}

                    {(selectedBillDetails.breakdown || []).length === 0 && (
                      <tr>
                        <td
                          colSpan="4"
                          className={`px-2 py-4 text-center ${muted}`}
                        >
                          No tariff breakdown available.
                        </td>
                      </tr>
                    )}
                  </tbody>

                </table>
              </div>

            </div>

            <div className={`rounded-xl border p-4 ${
              darkMode
                ? 'border-slate-700 bg-slate-800'
                : 'border-gray-200 bg-gray-50'
            }`}>
              <div className="flex items-center justify-between gap-3">
                <span className={muted}>
                  Tariff Plan
                </span>

                <span className="text-right font-medium">
                  {selectedBillDetails.tariff_plan_name ||
                    selectedBillDetails.tariff_plan ||
                    'Unavailable'}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="font-semibold">
                  Estimated Total
                </span>

                <span className="text-2xl font-bold text-emerald-500">
                  {formatAmount(
                    selectedBillDetails.estimated_amount,
                    selectedBillDetails.currency
                  )}
                </span>
              </div>

              <p className={`mt-3 text-xs ${muted}`}>
                {selectedBillDetails.has_tariff_snapshot
                  ? 'This bill uses the tariff information saved when it was calculated. Later tariff changes will not alter this historical bill.'
                  : 'This is a legacy bill without a saved tariff snapshot. Its breakdown may be reconstructed using the currently assigned tariff plan.'}
              </p>
            </div>

            <button
              onClick={closeBillDetails}
              className="mt-5 w-full rounded-xl bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-700"
            >
              Close Details
            </button>

          </div>
        </div>
      )}

    </div>
  )
}

export default BillHistory
