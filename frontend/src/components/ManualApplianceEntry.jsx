
import { useEffect, useState } from 'react'
import { Plus, Save, Zap } from 'lucide-react'
import { apiUrl } from '../api'

function ManualApplianceEntry({ darkMode }) {
  const [catalogue, setCatalogue] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [applianceName, setApplianceName] = useState('')
  const [category, setCategory] = useState('')
  const [wattage, setWattage] = useState('')
  const [quantity, setQuantity] = useState(1)

  const [loadingCatalogue, setLoadingCatalogue] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [savedAppliance, setSavedAppliance] = useState(null)

  const inputStyle = darkMode
    ? 'border-slate-700 bg-slate-950 text-white placeholder-slate-500'
    : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400'

  useEffect(() => {
    async function fetchCatalogue() {
      try {
        const response = await fetch(apiUrl('/api/appliance-catalogue'))
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load catalogue.')
        }

        setCatalogue(data.appliances || [])
      } catch (err) {
        setError(err.message)
      } finally {
        setLoadingCatalogue(false)
      }
    }

    fetchCatalogue()
  }, [])

  function handleApplianceChange(value) {
    setSelectedId(value)
    setError('')
    setSuccess('')
    setSavedAppliance(null)

    if (value === 'other') {
      setApplianceName('')
      setCategory('Other')
      setWattage('')
      return
    }

    const appliance = catalogue.find(
      item => String(item.id) === value
    )

    if (appliance) {
      setApplianceName(appliance.name)
      setCategory(appliance.category)
      setWattage(String(appliance.typical_wattage))
    } else {
      setApplianceName('')
      setCategory('')
      setWattage('')
    }
  }

  async function handleSave(event) {
    event.preventDefault()

    setError('')
    setSuccess('')
    setSavedAppliance(null)

    const watts = Number(wattage)
    const count = Number(quantity)

    if (!applianceName.trim()) {
      setError('Please enter the appliance name.')
      return
    }

    if (!Number.isFinite(watts) || watts <= 0) {
      setError('Please enter a valid wattage.')
      return
    }

    if (!Number.isInteger(count) || count < 1) {
      setError('Quantity must be at least 1.')
      return
    }

    setSaving(true)

    try {
      const response = await fetch(apiUrl('/api/appliances'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          user_id: 1,
          appliance_name: applianceName.trim(),
          category,
          wattage: watts,
          quantity: count
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save appliance.')
      }

      setSavedAppliance({
        name: applianceName,
        category,
        wattage: watts,
        quantity: count,
        totalLoad: watts * count
      })

      setSuccess('Appliance saved successfully!')

      // Automatically refresh saved appliances
      window.dispatchEvent(new Event('appliances-updated'))

    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">

      {/* Heading */}
      <div>
        <div className="flex items-center gap-2">
          <Plus className="text-blue-500" size={22} />

          <h2 className="text-xl font-bold">
            Manual Appliance Entry
          </h2>
        </div>

        <p className="mt-1 text-sm text-slate-400">
          Add an appliance without uploading an image.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
          {error}
        </div>
      )}

      {/* Success */}
      {success && (
        <div className="rounded-lg bg-green-500/10 p-3 text-sm text-green-500">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">

        {/* Appliance Selection */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Select appliance
          </label>

          <select
            value={selectedId}
            onChange={event =>
              handleApplianceChange(event.target.value)
            }
            disabled={loadingCatalogue}
            className={`w-full rounded-lg border p-3 outline-none ${inputStyle}`}
          >
            <option value="">
              {loadingCatalogue
                ? 'Loading catalogue...'
                : 'Choose appliance'}
            </option>

            {catalogue.map(item => (
              <option
                key={item.id}
                value={String(item.id)}
                className={
                  darkMode
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-900'
                }
              >
                {item.name}
              </option>
            ))}

            <option
              value="other"
              className={
                darkMode
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-900'
              }
            >
              Other / Not listed
            </option>
          </select>
        </div>

        {/* Appliance Name */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Appliance name
          </label>

          <input
            type="text"
            value={applianceName}
            onChange={event =>
              setApplianceName(event.target.value)
            }
            placeholder="Enter appliance name"
            className={`w-full rounded-lg border p-3 outline-none ${inputStyle}`}
            required
          />
        </div>

        {/* Category */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Category
          </label>

          <input
            type="text"
            value={category}
            onChange={event =>
              setCategory(event.target.value)
            }
            placeholder="Example: Cooling"
            className={`w-full rounded-lg border p-3 outline-none ${inputStyle}`}
          />
        </div>

        {/* Wattage */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Wattage (Watts)
          </label>

          <input
            type="number"
            min="0.01"
            step="0.01"
            value={wattage}
            onChange={event =>
              setWattage(event.target.value)
            }
            placeholder="Enter wattage"
            className={`w-full rounded-lg border p-3 outline-none ${inputStyle}`}
            required
          />

          {selectedId && selectedId !== 'other' && (
            <p className="mt-1 text-xs text-slate-400">
              Typical catalogue wattage is prefilled.
              You can edit it using your appliance's actual rating.
            </p>
          )}
        </div>

        {/* Quantity */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Quantity
          </label>

          <input
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={event =>
              setQuantity(event.target.value)
            }
            className={`w-full rounded-lg border p-3 outline-none ${inputStyle}`}
            required
          />
        </div>

        {/* Total Load */}
        {Number(wattage) > 0 && Number(quantity) > 0 && (
          <div className="rounded-xl bg-blue-500/10 p-4">
            <div className="flex items-center gap-2 text-blue-500">
              <Zap size={20} />

              <span className="font-semibold">
                Total Connected Load
              </span>
            </div>

            <p className="mt-2 text-2xl font-bold text-blue-500">
              {(Number(wattage) * Number(quantity)).toLocaleString()} W
            </p>

            <p className="text-xs text-slate-400">
              Wattage × Quantity
            </p>
          </div>
        )}

        {/* Save Button */}
        <button
          type="submit"
          disabled={saving || loadingCatalogue}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 p-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Save size={18} />
          {saving ? 'Saving...' : 'Save Appliance'}
        </button>

      </form>

      {/* Saved Details */}
      {savedAppliance && (
        <div className="rounded-xl border border-green-500/40 p-4">
          <h3 className="mb-3 font-bold text-green-500">
            Saved Appliance Details
          </h3>

          <div className="space-y-2 text-sm">
            <p>Appliance: {savedAppliance.name}</p>
            <p>Category: {savedAppliance.category || 'Not specified'}</p>
            <p>Wattage: {savedAppliance.wattage} W</p>
            <p>Quantity: {savedAppliance.quantity}</p>

            <p className="font-semibold">
              Total Load: {savedAppliance.totalLoad} W
            </p>
          </div>
        </div>
      )}

    </div>
  )
}

export default ManualApplianceEntry
