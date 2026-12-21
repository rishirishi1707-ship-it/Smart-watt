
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
} from 'lucide-react'

export default function TariffManagement({ darkMode = true, user }) {
  const isAdmin = user?.role === 'admin'

  const [planName, setPlanName] = useState('')
  const [region, setRegion] = useState('')
  const [currency, setCurrency] = useState('INR')
  const [planType, setPlanType] = useState('admin')

  const [slabs, setSlabs] = useState([
    { min_units: '0', max_units: '', rate_per_unit: '' },
  ])

  const [tariffs, setTariffs] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  const card = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200'

  const inputClass = `w-full rounded-xl border px-4 py-3 outline-none focus:border-emerald-500 ${
    darkMode
      ? 'bg-slate-950 border-slate-700 text-white'
      : 'bg-white border-slate-300 text-slate-900'
  }`

  const muted = darkMode ? 'text-slate-400' : 'text-slate-500'

  const fetchTariffs = async () => {
    setLoading(true)

    try {
      const response = await apiFetch('/api/tariffs')
      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load tariff plans')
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

  const updateSlab = (index, field, value) => {
    setSlabs((previous) =>
      previous.map((slab, i) =>
        i === index ? { ...slab, [field]: value } : slab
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
  }

  const removeSlab = (index) => {
    if (slabs.length === 1) return

    setSlabs((previous) =>
      previous.filter((_, i) => i !== index)
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setMessage('')

    if (!planName.trim()) {
      setMessage('Enter a tariff plan name.')
      setMessageType('error')
      return
    }

    if (!['admin', 'demo'].includes(planType)) {
      setMessage('Select a valid tariff plan type.')
      setMessageType('error')
      return
    }

    const formattedSlabs = slabs.map((slab) => ({
      min_units: Number(slab.min_units),
      max_units:
        slab.max_units === '' ? null : Number(slab.max_units),
      rate_per_unit: Number(slab.rate_per_unit),
    }))

    for (let i = 0; i < formattedSlabs.length; i++) {
      const slab = formattedSlabs[i]

      if (
        !Number.isFinite(slab.min_units) ||
        !Number.isFinite(slab.rate_per_unit) ||
        slab.min_units < 0 ||
        slab.rate_per_unit < 0
      ) {
        setMessage(`Check the unit and rate values in slab ${i + 1}.`)
        setMessageType('error')
        return
      }

      if (
        slab.max_units !== null &&
        (!Number.isFinite(slab.max_units) ||
          slab.max_units <= slab.min_units)
      ) {
        setMessage(
          `Slab ${i + 1} must have a maximum greater than its minimum.`
        )
        setMessageType('error')
        return
      }

      if (i === 0 && slab.min_units !== 0) {
        setMessage('The first slab must start at 0 units.')
        setMessageType('error')
        return
      }

      if (i < formattedSlabs.length - 1 && slab.max_units === null) {
        setMessage('Only the final slab can have no maximum limit.')
        setMessageType('error')
        return
      }

      if (
        i < formattedSlabs.length - 1 &&
        slab.max_units !== formattedSlabs[i + 1].min_units
      ) {
        setMessage('Slabs must be continuous without gaps or overlaps.')
        setMessageType('error')
        return
      }

      if (
        i === formattedSlabs.length - 1 &&
        slab.max_units !== null
      ) {
        setMessage('The final slab must have an open-ended maximum.')
        setMessageType('error')
        return
      }
    }

    setSaving(true)

    try {
      const response = await apiFetch('/api/tariffs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          plan_name: planName.trim(),
          region: region.trim() || null,
          currency: currency.trim().toUpperCase(),
          plan_type: planType,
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

      setMessage('Tariff plan created successfully.')
      setMessageType('success')

      setPlanName('')
      setRegion('')
      setCurrency('INR')
      setPlanType('admin')
      setSlabs([
        { min_units: '0', max_units: '', rate_per_unit: '' },
      ])

      await fetchTariffs()
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  const getPlanTypeBadge = (type) => {
    if (type === 'demo') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-500">
          <FlaskConical size={13} />
          Demo · Sample Rates
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-500">
        <ShieldCheck size={13} />
        Admin Tariff Plan
      </span>
    )
  }

  return (
    <div className="space-y-8">

      {/* ADMIN-ONLY TARIFF CREATION */}

      {isAdmin && (
        <section className={`rounded-2xl border p-5 md:p-7 ${card}`}>
          <div className="mb-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-500">
                <IndianRupee size={23} />
              </div>

              <div>
                <h3 className="text-xl font-semibold">
                  Create Tariff Plan
                </h3>
                <p className={`text-sm mt-1 ${muted}`}>
                  Define electricity rates and consumption slabs.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              <div>
                <label className="block text-sm font-medium mb-2">
                  Tariff Plan Name *
                </label>
                <input
                  className={inputClass}
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Example: Residential Standard"
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Region / Electricity Provider
                </label>
                <input
                  className={inputClass}
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Example: Chennai"
                  maxLength={100}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Currency
                </label>
                <input
                  className={inputClass}
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value.toUpperCase())
                  }
                  maxLength={3}
                  minLength={3}
                  placeholder="INR"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Tariff Plan Type *
                </label>

                <select
                  className={inputClass}
                  value={planType}
                  onChange={(e) => setPlanType(e.target.value)}
                  required
                >
                  <option value="admin">Admin Tariff Plan</option>
                  <option value="demo">Demo / Sample Plan</option>
                </select>

                <p className={`mt-2 text-xs ${muted}`}>
                  {planType === 'demo'
                    ? 'Sample rates for demonstration only. Not official electricity rates.'
                    : 'Admin-managed tariff plan. Verify provider rates before using for actual billing.'}
                </p>
              </div>

            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h4 className="font-semibold">Tariff Slabs</h4>
                  <p className={`text-xs mt-1 ${muted}`}>
                    Set the minimum, maximum and per-unit rate for each slab.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addSlab}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
                >
                  <Plus size={17} />
                  Add Slab
                </button>
              </div>

              <div className="space-y-4">
                {slabs.map((slab, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border p-4 ${
                      darkMode
                        ? 'border-slate-700 bg-slate-950/60'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-semibold text-sm">
                        Slab {index + 1}
                      </span>

                      <button
                        type="button"
                        disabled={slabs.length === 1}
                        onClick={() => removeSlab(index)}
                        className="rounded-lg p-2 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                        title="Remove slab"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className={`block text-xs mb-2 ${muted}`}>
                          Minimum Units
                        </label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.min_units}
                          onChange={(e) =>
                            updateSlab(index, 'min_units', e.target.value)
                          }
                          required
                        />
                      </div>

                      <div>
                        <label className={`block text-xs mb-2 ${muted}`}>
                          Maximum Units
                        </label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.max_units}
                          onChange={(e) =>
                            updateSlab(index, 'max_units', e.target.value)
                          }
                          placeholder={
                            index === slabs.length - 1
                              ? 'No limit'
                              : 'Enter maximum'
                          }
                        />
                      </div>

                      <div>
                        <label className={`block text-xs mb-2 ${muted}`}>
                          Rate Per Unit *
                        </label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.rate_per_unit}
                          onChange={(e) =>
                            updateSlab(
                              index,
                              'rate_per_unit',
                              e.target.value
                            )
                          }
                          placeholder="0.00"
                          required
                        />
                      </div>
                    </div>

                    {index === slabs.length - 1 && (
                      <p className={`mt-3 text-xs ${muted}`}>
                        Leave maximum units empty for the final open-ended slab.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {message && (
              <div
                className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                  messageType === 'success'
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : 'bg-red-500/10 text-red-500'
                }`}
              >
                {messageType === 'success'
                  ? <CheckCircle2 size={18} />
                  : <AlertCircle size={18} />}
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Create Tariff Plan'}
            </button>

          </form>
        </section>
      )}

      {/* TARIFF PLANS VISIBLE TO ALL USERS */}

      <section className={`rounded-2xl border p-5 md:p-7 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/10 p-3 text-blue-500">
              <Layers size={22} />
            </div>

            <div>
              <h3 className="text-xl font-semibold">
                Existing Tariff Plans
              </h3>
              <p className={`text-sm mt-1 ${muted}`}>
                Plans available for assigning to your meters.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchTariffs}
            disabled={loading}
            className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${
              darkMode
                ? 'bg-slate-800 hover:bg-slate-700'
                : 'bg-slate-100 hover:bg-slate-200'
            }`}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className={`py-6 text-center ${muted}`}>
            Loading tariff plans...
          </p>
        ) : tariffs.length === 0 ? (
          <p className={`py-8 text-center ${muted}`}>
            No tariff plans have been created yet.
          </p>
        ) : (
          <div className="space-y-4">
            {tariffs.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-xl border p-4 ${
                  darkMode ? 'border-slate-700' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-semibold">{plan.plan_name}</h4>

                    <div className="mt-2">
                      {getPlanTypeBadge(plan.plan_type)}
                    </div>

                    <p className={`mt-2 text-sm ${muted}`}>
                      {plan.region || 'Region not specified'} · {plan.currency}
                    </p>

                    {plan.plan_type === 'demo' && (
                      <p className="mt-2 text-xs text-amber-500">
                        Sample rates only. Do not treat these as verified provider rates.
                      </p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs ${
                      plan.is_active
                        ? 'bg-emerald-500/10 text-emerald-500'
                        : 'bg-slate-500/10 text-slate-400'
                    }`}
                  >
                    {plan.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-80 text-sm text-left">
                    <thead>
                      <tr className={muted}>
                        <th className="py-2 pr-3">From Units</th>
                        <th className="py-2 pr-3">To Units</th>
                        <th className="py-2">Rate / Unit</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(plan.slabs || []).map((slab, index) => (
                        <tr
                          key={index}
                          className={`border-t ${
                            darkMode
                              ? 'border-slate-800'
                              : 'border-slate-100'
                          }`}
                        >
                          <td className="py-2 pr-3">
                            {slab.min_units}
                          </td>

                          <td className="py-2 pr-3">
                            {slab.max_units == null
                              ? 'No limit'
                              : slab.max_units}
                          </td>

                          <td className="py-2">
                            {plan.currency}{' '}
                            {Number(slab.rate_per_unit).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
