
import { useEffect, useState } from 'react'
import { apiFetch, readApiResponse } from '../api'
import {
  Plus,
  Trash2,
  IndianRupee,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Layers,
  ShieldCheck,
  FlaskConical,
  Zap,
} from 'lucide-react'

export default function TariffManagement({ darkMode = true, user }) {
  const isAdmin = user?.role === 'admin'

  const [currency, setCurrency] = useState('INR')

  // Confirmed Admin tariff rates.
  const initialSlabs = [
    {
      min_units: '0',
      max_units: '100',
      rate_per_unit: '2.50',
    },
    {
      min_units: '100',
      max_units: '200',
      rate_per_unit: '4.50',
    },
    {
      min_units: '200',
      max_units: '',
      rate_per_unit: '6.00',
    },
  ]

  const [slabs, setSlabs] = useState(initialSlabs)

  const [tariffs, setTariffs] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  // --------------------------------------------------
  // THEME STYLES
  // --------------------------------------------------

  const card = darkMode
    ? 'bg-[#151b2b] border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-900'

  const inputClass = `w-full rounded-xl border px-4 py-3 outline-none transition focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${
    darkMode
      ? 'bg-[#0d1321] border-slate-700 text-white'
      : 'bg-white border-slate-300 text-slate-900'
  }`

  const muted = darkMode
    ? 'text-slate-400'
    : 'text-slate-500'

  // --------------------------------------------------
  // FETCH TARIFF PLANS
  // --------------------------------------------------

  const fetchTariffs = async () => {
    setLoading(true)

    try {
      const response = await apiFetch('/api/tariffs')
      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to load tariff plans'
        )
      }

      setTariffs(data.tariffs || [])
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTariffs()
  }, [])

  // --------------------------------------------------
  // SHOW ONE CANONICAL PLAN PER TYPE
  // --------------------------------------------------

  const getVisibleTariffs = () => {
    const activePlans = tariffs.filter(
      (plan) =>
        plan.is_active &&
        Array.isArray(plan.slabs) &&
        plan.slabs.length > 0
    )

    // Admin: prefer the newest active Admin plan.
    const adminPlans = activePlans
      .filter((plan) => plan.plan_type === 'admin')
      .sort((a, b) => b.id - a.id)

    const adminPlan = adminPlans[0] || null

    // Demo: prefer the oldest active Demo plan.
    // This preserves the existing meter-linked tariff.
    const demoPlans = activePlans
      .filter((plan) => plan.plan_type === 'demo')
      .sort((a, b) => a.id - b.id)

    const demoPlan = demoPlans[0] || null

    return [adminPlan, demoPlan].filter(Boolean)
  }

  const visibleTariffs = getVisibleTariffs()

  // --------------------------------------------------
  // SLAB MANAGEMENT
  // --------------------------------------------------

  const updateSlab = (index, field, value) => {
    setSlabs((previous) =>
      previous.map((slab, i) =>
        i === index
          ? { ...slab, [field]: value }
          : slab
      )
    )
  }

  const addSlab = () => {
    setSlabs((previous) => {
      const updated = [...previous]
      const last = updated[updated.length - 1]

      if (last.max_units === '') {
        setMessage(
          'Enter a maximum unit value for the previous slab first.'
        )
        setMessageType('error')
        return previous
      }

      updated.push({
        min_units: last.max_units,
        max_units: '',
        rate_per_unit: '',
      })

      return updated
    })

    setMessage('')
  }

  const removeSlab = (index) => {
    if (slabs.length === 1) return

    setSlabs((previous) =>
      previous.filter((_, i) => i !== index)
    )
  }

  // --------------------------------------------------
  // CREATE ADMIN TARIFF PLAN
  // --------------------------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault()

    setMessage('')

    const formattedSlabs = slabs.map((slab) => ({
      min_units: Number(slab.min_units),

      max_units:
        slab.max_units === ''
          ? null
          : Number(slab.max_units),

      rate_per_unit: Number(slab.rate_per_unit),
    }))

    // Validate slabs.
    for (let i = 0; i < formattedSlabs.length; i++) {
      const slab = formattedSlabs[i]

      if (
        !Number.isFinite(slab.min_units) ||
        !Number.isFinite(slab.rate_per_unit) ||
        slab.min_units < 0 ||
        slab.rate_per_unit < 0
      ) {
        setMessage(
          `Check the unit and rate values in slab ${i + 1}.`
        )
        setMessageType('error')
        return
      }

      if (
        slab.max_units !== null &&
        (
          !Number.isFinite(slab.max_units) ||
          slab.max_units <= slab.min_units
        )
      ) {
        setMessage(
          `Slab ${i + 1} must have a maximum greater than its minimum.`
        )
        setMessageType('error')
        return
      }

      if (i === 0 && slab.min_units !== 0) {
        setMessage(
          'The first slab must start at 0 units.'
        )
        setMessageType('error')
        return
      }

      if (
        i < formattedSlabs.length - 1 &&
        slab.max_units === null
      ) {
        setMessage(
          'Only the final slab can have no maximum limit.'
        )
        setMessageType('error')
        return
      }

      if (
        i < formattedSlabs.length - 1 &&
        slab.max_units !== formattedSlabs[i + 1].min_units
      ) {
        setMessage(
          'Slabs must be continuous without gaps or overlaps.'
        )
        setMessageType('error')
        return
      }

      if (
        i === formattedSlabs.length - 1 &&
        slab.max_units !== null
      ) {
        setMessage(
          'The final slab must have an open-ended maximum.'
        )
        setMessageType('error')
        return
      }
    }

    if (currency.trim().length !== 3) {
      setMessage('Enter a valid three-letter currency code.')
      setMessageType('error')
      return
    }

    setSaving(true)

    try {
      const response = await apiFetch('/api/tariffs', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          plan_name: 'Admin Tariff Plan',
          currency: currency.trim().toUpperCase(),
          plan_type: 'admin',
          slabs: formattedSlabs,
        }),
      })

      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          'Failed to create tariff plan'
        )
      }

      setMessage(
        'Admin Tariff Plan created successfully.'
      )
      setMessageType('success')

      setCurrency('INR')
      setSlabs(initialSlabs)

      await fetchTariffs()

    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------
  // PLAN BADGES
  // --------------------------------------------------

  const getPlanTypeBadge = (type) => {
    if (type === 'demo') {
      return (
        <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-400">
          <FlaskConical size={14} />
          DEMO PLAN
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-400">
        <ShieldCheck size={14} />
        ADMIN PLAN
      </span>
    )
  }

  // --------------------------------------------------
  // TARIFF PLAN CARD
  // --------------------------------------------------

  const renderTariffCard = (plan) => {
    const isDemo = plan.plan_type === 'demo'

    const accent = isDemo
      ? {
          border: 'border-amber-500/30',
          background: 'bg-gradient-to-br from-amber-500/10 via-[#151b2b] to-[#151b2b]',
          icon: 'bg-amber-500/15 text-amber-400',
          heading: 'text-amber-400',
          table: 'bg-amber-500/5',
          line: 'border-amber-500/15',
        }
      : {
          border: 'border-blue-500/30',
          background: 'bg-gradient-to-br from-blue-500/10 via-[#151b2b] to-[#151b2b]',
          icon: 'bg-blue-500/15 text-blue-400',
          heading: 'text-blue-400',
          table: 'bg-blue-500/5',
          line: 'border-blue-500/15',
        }

    return (
      <article
        key={plan.id}
        className={`overflow-hidden rounded-2xl border ${accent.border} ${accent.background} shadow-lg`}
      >
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 md:p-6">

          <div className="flex items-start gap-4">
            <div className={`rounded-2xl p-3 ${accent.icon}`}>
              {isDemo
                ? <FlaskConical size={25} />
                : <ShieldCheck size={25} />}
            </div>

            <div>
              <h4 className="text-lg font-bold">
                {isDemo
                  ? 'Demo Tariff Plan'
                  : 'Admin Tariff Plan'}
              </h4>

              <div className="mt-2">
                {getPlanTypeBadge(plan.plan_type)}
              </div>

              <p className={`mt-3 text-sm ${muted}`}>
                {isDemo
                  ? 'Sample electricity rates for demonstration.'
                  : 'Administrator-managed electricity tariff rates.'}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Active
          </span>
        </div>

        {/* Rate Table */}
        <div className="px-5 pb-5 md:px-6 md:pb-6">

          <div className={`overflow-hidden rounded-xl border ${accent.line} ${accent.table}`}>
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <IndianRupee
                  size={17}
                  className={accent.heading}
                />

                <span className="text-sm font-semibold">
                  Electricity Rate Structure
                </span>
              </div>

              <span className={`text-xs font-semibold ${accent.heading}`}>
                {plan.currency}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[380px] text-sm text-left">

                <thead>
                  <tr className={`border-b ${accent.line} ${muted}`}>
                    <th className="px-4 py-3 font-medium">
                      From Units
                    </th>

                    <th className="px-4 py-3 font-medium">
                      To Units
                    </th>

                    <th className="px-4 py-3 text-right font-medium">
                      Rate / Unit
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {(plan.slabs || []).map((slab, index) => (
                    <tr
                      key={index}
                      className={`border-b last:border-0 ${accent.line}`}
                    >
                      <td className="px-4 py-3 font-medium">
                        {Number(slab.min_units).toLocaleString('en-IN')}
                      </td>

                      <td className="px-4 py-3">
                        {slab.max_units == null
                          ? 'Above'
                          : Number(slab.max_units).toLocaleString('en-IN')}
                      </td>

                      <td className={`px-4 py-3 text-right font-bold ${accent.heading}`}>
                        ₹{Number(slab.rate_per_unit).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          </div>

          {isDemo && (
            <p className="mt-3 text-xs text-amber-400/80">
              Sample rates only. These are not verified electricity-provider rates.
            </p>
          )}

          {!isDemo && (
            <p className="mt-3 text-xs text-blue-400/80">
              Rates configured by the administrator.
            </p>
          )}
        </div>
      </article>
    )
  }

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div className="space-y-7">

      {/* PAGE HEADING */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
              <Layers size={24} />
            </div>

            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Tariff Management
              </h2>

              <p className={`mt-1 text-sm ${muted}`}>
                Manage electricity rates and consumption slabs.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchTariffs}
          disabled={loading}
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
            darkMode
              ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
              : 'border-slate-200 bg-white hover:bg-slate-100'
          }`}
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>

      </div>

      {/* MESSAGE */}

      {message && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            messageType === 'success'
              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
              : 'border-red-500/20 bg-red-500/10 text-red-400'
          }`}
        >
          {messageType === 'success'
            ? <CheckCircle2 size={19} className="shrink-0" />
            : <AlertCircle size={19} className="shrink-0" />}

          <span>{message}</span>
        </div>
      )}

      {/* ADMIN CREATE FORM */}

      {isAdmin && !loading && !visibleTariffs.some(
        (plan) => plan.plan_type === 'admin'
      ) && (
        <section className={`rounded-2xl border p-5 md:p-6 ${card}`}>

          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
              <Plus size={23} />
            </div>

            <div>
              <h3 className="text-lg font-bold">
                Create Admin Tariff Plan
              </h3>

              <p className={`mt-1 text-sm ${muted}`}>
                Configure the administrator tariff rates.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Currency */}

            <div className="max-w-xs">
              <label className="mb-2 block text-sm font-medium">
                Currency
              </label>

              <input
                className={inputClass}
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value.toUpperCase())
                }
                maxLength={3}
                minLength={3}
                placeholder="INR"
                required
              />
            </div>

            {/* Slabs */}

            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <div>
                  <h4 className="font-semibold">
                    Tariff Slabs
                  </h4>

                  <p className={`mt-1 text-xs ${muted}`}>
                    Configure the unit ranges and per-unit rates.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addSlab}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Plus size={17} />
                  Add Slab
                </button>

              </div>

              <div className="space-y-3">

                {slabs.map((slab, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border p-4 ${
                      darkMode
                        ? 'border-slate-700 bg-[#0d1321]'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >

                    <div className="mb-4 flex items-center justify-between">

                      <span className="text-sm font-semibold">
                        Slab {index + 1}
                      </span>

                      <button
                        type="button"
                        disabled={slabs.length === 1}
                        onClick={() => removeSlab(index)}
                        className="rounded-lg p-2 text-red-400 transition hover:bg-red-500/10 disabled:opacity-30"
                        title="Remove slab"
                      >
                        <Trash2 size={17} />
                      </button>

                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

                      <div>
                        <label className={`mb-2 block text-xs ${muted}`}>
                          Minimum Units
                        </label>

                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.min_units}
                          onChange={(event) =>
                            updateSlab(
                              index,
                              'min_units',
                              event.target.value
                            )
                          }
                          required
                        />
                      </div>

                      <div>
                        <label className={`mb-2 block text-xs ${muted}`}>
                          Maximum Units
                        </label>

                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.max_units}
                          onChange={(event) =>
                            updateSlab(
                              index,
                              'max_units',
                              event.target.value
                            )
                          }
                          placeholder={
                            index === slabs.length - 1
                              ? 'No limit'
                              : 'Enter maximum'
                          }
                        />
                      </div>

                      <div>
                        <label className={`mb-2 block text-xs ${muted}`}>
                          Rate Per Unit (₹)
                        </label>

                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.rate_per_unit}
                          onChange={(event) =>
                            updateSlab(
                              index,
                              'rate_per_unit',
                              event.target.value
                            )
                          }
                          placeholder="0.00"
                          required
                        />
                      </div>

                    </div>

                    {index === slabs.length - 1 && (
                      <p className={`mt-3 text-xs ${muted}`}>
                        Leave maximum units empty for the final slab.
                      </p>
                    )}

                  </div>
                ))}

              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ShieldCheck size={18} />

              {saving
                ? 'Creating Admin Plan...'
                : 'Create Admin Tariff Plan'}
            </button>

          </form>
        </section>
      )}

      {/* EXISTING TARIFF PLANS */}

      <section className="space-y-5">

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-500/10 p-3 text-slate-400">
            <Zap size={22} />
          </div>

          <div>
            <h3 className="text-xl font-bold">
              Available Tariff Plans
            </h3>

            <p className={`mt-1 text-sm ${muted}`}>
              Active electricity tariff configurations.
            </p>
          </div>
        </div>

        {loading ? (
          <div className={`rounded-2xl border p-8 text-center ${card}`}>
            <RefreshCw
              size={22}
              className="mx-auto mb-3 animate-spin text-blue-400"
            />

            <p className={muted}>
              Loading tariff plans...
            </p>
          </div>
        ) : visibleTariffs.length === 0 ? (
          <div className={`rounded-2xl border p-8 text-center ${card}`}>
            <Layers
              size={30}
              className="mx-auto mb-3 text-slate-400"
            />

            <h4 className="font-semibold">
              No active tariff plans available
            </h4>

            <p className={`mt-2 text-sm ${muted}`}>
              An administrator can create a tariff plan to get started.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {visibleTariffs.map(renderTariffCard)}
          </div>
        )}

      </section>

    </div>
  )
}
