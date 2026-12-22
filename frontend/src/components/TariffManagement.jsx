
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
  Pencil,
  Power,
  X,
} from 'lucide-react'

const INITIAL_SLABS = [
  { min_units: '0', max_units: '100', rate_per_unit: '2.50' },
  { min_units: '100', max_units: '200', rate_per_unit: '4.50' },
  { min_units: '200', max_units: '', rate_per_unit: '6.00' },
]

export default function TariffManagement({ darkMode = true, user }) {
  const isAdmin = user?.role === 'admin'

  const [planName, setPlanName] = useState('')
  const [currency, setCurrency] = useState('INR')
  const [slabs, setSlabs] = useState(INITIAL_SLABS)
  const [tariffs, setTariffs] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [actionId, setActionId] = useState(null)
  const [editingId, setEditingId] = useState(null)

  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')

  const card = darkMode
    ? 'bg-[#151b2b] border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-900'

  const inputClass = `w-full rounded-xl border px-4 py-3 outline-none transition focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${
    darkMode
      ? 'bg-[#0d1321] border-slate-700 text-white'
      : 'bg-white border-slate-300 text-slate-900'
  }`

  const muted = darkMode ? 'text-slate-400' : 'text-slate-500'

  const showMessage = (text, type = 'success') => {
    setMessage(text)
    setMessageType(type)
  }

  // --------------------------------------------------
  // FETCH TARIFF PLANS
  // --------------------------------------------------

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
      showMessage(error.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTariffs()
  }, [])

  // --------------------------------------------------
  // VISIBLE PLANS
  // --------------------------------------------------

  const getVisibleTariffs = () => {
    const adminPlans = tariffs
      .filter((plan) => plan.plan_type === 'admin')
      .filter((plan) => isAdmin || plan.is_active)
      .sort((a, b) => b.id - a.id)

    const demoPlan = tariffs
      .filter((plan) => plan.plan_type === 'demo' && plan.is_active)
      .sort((a, b) => a.id - b.id)[0]

    return [
      ...adminPlans,
      ...(demoPlan ? [demoPlan] : []),
    ]
  }

  const visibleTariffs = getVisibleTariffs()

  // --------------------------------------------------
  // SLAB MANAGEMENT
  // --------------------------------------------------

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
        showMessage(
          'Enter a maximum unit value for the previous slab first.',
          'error'
        )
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

  const resetForm = () => {
    setPlanName('')
    setCurrency('INR')
    setSlabs(INITIAL_SLABS.map((slab) => ({ ...slab })))
    setEditingId(null)
  }

  // --------------------------------------------------
  // VALIDATE SLABS
  // --------------------------------------------------

  const validateForm = () => {
    if (!planName.trim()) {
      showMessage('Enter a tariff plan name.', 'error')
      return null
    }

    if (planName.trim().length > 100) {
      showMessage('Plan name cannot exceed 100 characters.', 'error')
      return null
    }

    if (currency.trim().length !== 3) {
      showMessage('Enter a valid three-letter currency code.', 'error')
      return null
    }

    if (!slabs.length) {
      showMessage('Add at least one tariff slab.', 'error')
      return null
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
        showMessage(`Check the unit and rate values in slab ${i + 1}.`, 'error')
        return null
      }

      if (
        slab.max_units !== null &&
        (
          !Number.isFinite(slab.max_units) ||
          slab.max_units <= slab.min_units
        )
      ) {
        showMessage(
          `Slab ${i + 1} must have a maximum greater than its minimum.`,
          'error'
        )
        return null
      }

      if (i === 0 && slab.min_units !== 0) {
        showMessage('The first slab must start at 0 units.', 'error')
        return null
      }

      if (
        i < formattedSlabs.length - 1 &&
        slab.max_units === null
      ) {
        showMessage('Only the final slab can have no maximum limit.', 'error')
        return null
      }

      if (
        i < formattedSlabs.length - 1 &&
        slab.max_units !== formattedSlabs[i + 1].min_units
      ) {
        showMessage('Slabs must be continuous without gaps or overlaps.', 'error')
        return null
      }

      if (
        i === formattedSlabs.length - 1 &&
        slab.max_units !== null
      ) {
        showMessage('The final slab must have an open-ended maximum.', 'error')
        return null
      }
    }

    return formattedSlabs
  }

  // --------------------------------------------------
  // CREATE OR UPDATE PLAN
  // --------------------------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!isAdmin || saving) return

    setMessage('')

    const formattedSlabs = validateForm()
    if (!formattedSlabs) return

    setSaving(true)

    try {
      const isEditing = editingId !== null

      const response = await apiFetch(
        isEditing ? `/api/tariffs/${editingId}` : '/api/tariffs',
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan_name: planName.trim(),
            currency: currency.trim().toUpperCase(),
            ...(!isEditing ? { plan_type: 'admin' } : {}),
            slabs: formattedSlabs,
          }),
        }
      )

      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(
          data.error || data.message ||
          (isEditing ? 'Failed to update tariff plan' : 'Failed to create tariff plan')
        )
      }

      showMessage(
        isEditing
          ? `${planName.trim()} updated successfully.`
          : `${planName.trim()} created successfully.`
      )

      resetForm()
      await fetchTariffs()
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  // --------------------------------------------------
  // EDIT PLAN
  // --------------------------------------------------

  const handleEdit = (plan) => {
    if (!isAdmin || plan.plan_type !== 'admin' || !plan.is_active) return

    setEditingId(plan.id)
    setPlanName(plan.plan_name || '')
    setCurrency(plan.currency || 'INR')

    setSlabs(
      (plan.slabs || []).map((slab) => ({
        min_units: String(slab.min_units),
        max_units: slab.max_units == null ? '' : String(slab.max_units),
        rate_per_unit: String(slab.rate_per_unit),
      }))
    )

    showMessage(`Editing ${plan.plan_name}.`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // --------------------------------------------------
  // DELETE PLAN
  // --------------------------------------------------

  const handleDelete = async (plan) => {
    if (!isAdmin || plan.plan_type !== 'admin') return

    const confirmed = window.confirm(
      `Delete "${plan.plan_name}"?\n\nThis action cannot be undone. Plans assigned to meters or referenced by bills cannot be deleted.`
    )

    if (!confirmed) return

    setActionId(plan.id)
    setMessage('')

    try {
      const response = await apiFetch(`/api/tariffs/${plan.id}`, {
        method: 'DELETE',
      })

      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Unable to delete tariff plan')
      }

      if (editingId === plan.id) resetForm()

      showMessage(`${plan.plan_name} deleted successfully.`)
      await fetchTariffs()
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setActionId(null)
    }
  }

  // --------------------------------------------------
  // DEACTIVATE PLAN
  // --------------------------------------------------

  const handleDeactivate = async (plan) => {
    if (
      !isAdmin ||
      plan.plan_type !== 'admin' ||
      !plan.is_active
    ) return

    const confirmed = window.confirm(
      `Deactivate "${plan.plan_name}"?\n\nIt will no longer be available for normal users to select. Existing meter and bill history will be preserved.`
    )

    if (!confirmed) return

    setActionId(plan.id)
    setMessage('')

    try {
      const response = await apiFetch(
        `/api/tariffs/${plan.id}/deactivate`,
        { method: 'PATCH' }
      )

      const data = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Unable to deactivate tariff plan')
      }

      if (editingId === plan.id) resetForm()

      showMessage(`${plan.plan_name} deactivated successfully.`)
      await fetchTariffs()
    } catch (error) {
      showMessage(error.message, 'error')
    } finally {
      setActionId(null)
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
    const isBusy = actionId === plan.id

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
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 md:p-6">
          <div className="flex items-start gap-4">
            <div className={`rounded-2xl p-3 ${accent.icon}`}>
              {isDemo ? <FlaskConical size={25} /> : <ShieldCheck size={25} />}
            </div>

            <div>
              <h4 className="text-lg font-bold">
                {plan.plan_name || 'Tariff Plan'}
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

          <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            plan.is_active
              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
              : 'border-slate-500/20 bg-slate-500/10 text-slate-400'
          }`}>
            <span className={`h-2 w-2 rounded-full ${
              plan.is_active ? 'bg-emerald-400' : 'bg-slate-400'
            }`} />
            {plan.is_active ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="px-5 pb-5 md:px-6 md:pb-6">
          <div className={`overflow-hidden rounded-xl border ${accent.line} ${accent.table}`}>
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <div className="flex items-center gap-2">
                <IndianRupee size={17} className={accent.heading} />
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
                    <th className="px-4 py-3 font-medium">From Units</th>
                    <th className="px-4 py-3 font-medium">To Units</th>
                    <th className="px-4 py-3 text-right font-medium">Rate / Unit</th>
                  </tr>
                </thead>

                <tbody>
                  {(plan.slabs || []).map((slab, index) => (
                    <tr key={slab.id ?? index} className={`border-b last:border-0 ${accent.line}`}>
                      <td className="px-4 py-3 font-medium">
                        {Number(slab.min_units).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        {slab.max_units == null
                          ? 'Above'
                          : Number(slab.max_units).toLocaleString('en-IN')}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${accent.heading}`}>
                        {plan.currency} {Number(slab.rate_per_unit).toFixed(2)}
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

          {/* ADMIN-ONLY MANAGEMENT CONTROLS */}
          {isAdmin && !isDemo && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
              {plan.is_active && (
                <button
                  type="button"
                  disabled={isBusy || saving}
                  onClick={() => handleEdit(plan)}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <Pencil size={15} />
                  Edit
                </button>
              )}

              {plan.is_active && (
                <button
                  type="button"
                  disabled={isBusy || saving}
                  onClick={() => handleDeactivate(plan)}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-400 transition hover:bg-amber-500/20 disabled:opacity-50"
                >
                  <Power size={15} />
                  Deactivate
                </button>
              )}

              <button
                type="button"
                disabled={isBusy || saving}
                onClick={() => handleDelete(plan)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
              >
                <Trash2 size={15} />
                {isBusy ? 'Processing...' : 'Delete'}
              </button>
            </div>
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
      <div className="flex flex-wrap items-center justify-between gap-4">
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
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {message && (
        <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
          messageType === 'success'
            ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
            : 'border-red-500/20 bg-red-500/10 text-red-400'
        }`}>
          {messageType === 'success'
            ? <CheckCircle2 size={19} className="shrink-0" />
            : <AlertCircle size={19} className="shrink-0" />}
          <span>{message}</span>
        </div>
      )}

      {/* ADMIN CREATE / EDIT FORM */}
      {isAdmin && !loading && (
        <section className={`rounded-2xl border p-5 md:p-6 ${card}`}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-500/10 p-3 text-blue-400">
                {editingId !== null ? <Pencil size={23} /> : <Plus size={23} />}
              </div>

              <div>
                <h3 className="text-lg font-bold">
                  {editingId !== null ? 'Edit Tariff Plan' : 'Create Admin Tariff Plan'}
                </h3>
                <p className={`mt-1 text-sm ${muted}`}>
                  Configure the plan name, currency and electricity rates.
                </p>
              </div>
            </div>

            {editingId !== null && (
              <button
                type="button"
                onClick={() => {
                  resetForm()
                  showMessage('Edit cancelled.')
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-sm hover:bg-slate-700/30"
              >
                <X size={16} />
                Cancel
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Tariff Plan Name
                </label>
                <input
                  className={inputClass}
                  type="text"
                  value={planName}
                  onChange={(event) => setPlanName(event.target.value)}
                  placeholder="Example: Chennai Residential Plan"
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Currency
                </label>
                <input
                  className={inputClass}
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                  maxLength={3}
                  minLength={3}
                  placeholder="INR"
                  required
                />
              </div>
            </div>

            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-semibold">Tariff Slabs</h4>
                  <p className={`mt-1 text-xs ${muted}`}>
                    Configure unit ranges and per-unit rates.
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
                          onChange={(event) => updateSlab(index, 'min_units', event.target.value)}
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
                          onChange={(event) => updateSlab(index, 'max_units', event.target.value)}
                          placeholder={index === slabs.length - 1 ? 'No limit' : 'Enter maximum'}
                        />
                      </div>

                      <div>
                        <label className={`mb-2 block text-xs ${muted}`}>
                          Rate Per Unit ({currency})
                        </label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={slab.rate_per_unit}
                          onChange={(event) => updateSlab(index, 'rate_per_unit', event.target.value)}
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
                ? 'Saving Tariff Plan...'
                : editingId !== null
                  ? 'Update Tariff Plan'
                  : 'Create Tariff Plan'}
            </button>
          </form>
        </section>
      )}

      {/* AVAILABLE TARIFF PLANS */}
      <section className="space-y-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-slate-500/10 p-3 text-slate-400">
            <Zap size={22} />
          </div>

          <div>
            <h3 className="text-xl font-bold">Available Tariff Plans</h3>
            <p className={`mt-1 text-sm ${muted}`}>
              {isAdmin
                ? 'View and manage tariff configurations.'
                : 'Active electricity tariff configurations.'}
            </p>
          </div>
        </div>

        {loading ? (
          <div className={`rounded-2xl border p-8 text-center ${card}`}>
            <RefreshCw size={22} className="mx-auto mb-3 animate-spin text-blue-400" />
            <p className={muted}>Loading tariff plans...</p>
          </div>
        ) : visibleTariffs.length === 0 ? (
          <div className={`rounded-2xl border p-8 text-center ${card}`}>
            <Layers size={30} className="mx-auto mb-3 text-slate-400" />
            <h4 className="font-semibold">No tariff plans available</h4>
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
