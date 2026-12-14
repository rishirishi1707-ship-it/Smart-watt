
import { useCallback, useEffect, useState } from 'react'
import {
  RefreshCw,
  Plug,
  Zap,
  AlertCircle,
  Pencil,
  Trash2,
  Save,
  X,
} from 'lucide-react'
import { apiUrl } from '../api'

function SavedAppliances({ darkMode }) {
  const [appliances, setAppliances] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState(null)

  const [editForm, setEditForm] = useState({
    appliance_name: '',
    category: '',
    wattage: '',
    quantity: '1',
  })

  const [actionLoadingId, setActionLoadingId] = useState(null)

  const fetchAppliances = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        apiUrl('/api/appliances?user_id=1')
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to retrieve appliances.')
      }

      // Newest appliance IDs appear first.
      const sortedAppliances = [...(data.appliances || [])].sort(
        (a, b) => Number(b.id) - Number(a.id)
      )

      setAppliances(sortedAppliances)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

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

  // Start editing an appliance
  const handleEdit = (appliance) => {
    setEditingId(appliance.id)

    setEditForm({
      appliance_name: appliance.appliance_name,
      category: appliance.category || '',
      wattage: String(appliance.wattage),
      quantity: String(appliance.quantity),
    })

    setError('')
  }

  // Handle edit form changes
  const handleEditChange = (event) => {
    const { name, value } = event.target

    setEditForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingId(null)

    setEditForm({
      appliance_name: '',
      category: '',
      wattage: '',
      quantity: '1',
    })
  }

  // Save edited appliance
  const handleUpdate = async (applianceId) => {
    const parsedWattage = Number(editForm.wattage)
    const parsedQuantity = Number(editForm.quantity)

    if (!editForm.appliance_name.trim()) {
      setError('Appliance name cannot be empty.')
      return
    }

    if (!Number.isFinite(parsedWattage) || parsedWattage <= 0) {
      setError('Enter a valid wattage.')
      return
    }

    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1
    ) {
      setError('Enter a valid quantity.')
      return
    }

    setActionLoadingId(applianceId)
    setError('')

    try {
      const response = await fetch(
        apiUrl(`/api/appliances/${applianceId}`),
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            appliance_name: editForm.appliance_name.trim(),
            category: editForm.category.trim(),
            wattage: parsedWattage,
            quantity: parsedQuantity,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to update appliance.'
        )
      }

      setEditingId(null)

      window.dispatchEvent(new Event('appliances-updated'))
    } catch (err) {
      setError(err.message)
    } finally {
      setActionLoadingId(null)
    }
  }

  // Delete appliance
  const handleDelete = async (appliance) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${appliance.appliance_name}"?`
    )

    if (!confirmed) return

    setActionLoadingId(appliance.id)
    setError('')

    try {
      const response = await fetch(
        apiUrl(`/api/appliances/${appliance.id}`),
        {
          method: 'DELETE',
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to delete appliance.'
        )
      }

      if (editingId === appliance.id) {
        setEditingId(null)
      }

      window.dispatchEvent(new Event('appliances-updated'))
    } catch (err) {
      setError(err.message)
    } finally {
      setActionLoadingId(null)
    }
  }

  const cardStyle = darkMode
    ? 'border-slate-700 bg-slate-950'
    : 'border-slate-200 bg-slate-50'

  const inputStyle = darkMode
    ? 'border-slate-600 bg-slate-900 text-white'
    : 'border-slate-300 bg-white text-slate-900'

  return (
    <section className="mt-8">

      {/* Heading */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Plug className="text-emerald-500" size={22} />
            Your Saved Appliances
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Newly added appliances appear first.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAppliances}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-500 px-4 py-2 text-sm transition hover:border-emerald-500 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <p className="py-6 text-center text-slate-400">
          Loading saved appliances...
        </p>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-red-500">
          <AlertCircle size={20} className="shrink-0" />
          {error}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && appliances.length === 0 && (
        <div className={`rounded-xl border border-dashed p-8 text-center ${cardStyle}`}>
          <Plug size={32} className="mx-auto mb-3 text-slate-400" />

          <h3 className="font-semibold">
            No appliances saved yet
          </h3>

          <p className="mt-2 text-sm text-slate-400">
            Use Image Scanner or Manual Entry to add your first appliance.
          </p>
        </div>
      )}

      {/* Saved Appliance Cards */}
      {!loading && appliances.length > 0 && (
        <>
          <p className="mb-4 text-sm text-slate-400">
            Total saved records: {appliances.length}
          </p>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

            {appliances.map((appliance) => {
              const totalLoad =
                Number(appliance.wattage) *
                Number(appliance.quantity)

              const isEditing = editingId === appliance.id
              const isBusy = actionLoadingId === appliance.id

              return (
                <div
                  key={appliance.id}
                  className={`rounded-xl border p-5 transition hover:border-emerald-500 ${cardStyle}`}
                >

                  {isEditing ? (
                    <div className="space-y-4">

                      <h3 className="font-bold text-lg">
                        Edit Appliance
                      </h3>

                      <div>
                        <label className="mb-1 block text-sm">
                          Appliance Name
                        </label>

                        <input
                          name="appliance_name"
                          value={editForm.appliance_name}
                          onChange={handleEditChange}
                          className={`w-full rounded-lg border p-2 ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm">
                          Category
                        </label>

                        <input
                          name="category"
                          value={editForm.category}
                          onChange={handleEditChange}
                          className={`w-full rounded-lg border p-2 ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm">
                          Wattage (W)
                        </label>

                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          name="wattage"
                          value={editForm.wattage}
                          onChange={handleEditChange}
                          className={`w-full rounded-lg border p-2 ${inputStyle}`}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm">
                          Quantity
                        </label>

                        <input
                          type="number"
                          min="1"
                          step="1"
                          name="quantity"
                          value={editForm.quantity}
                          onChange={handleEditChange}
                          className={`w-full rounded-lg border p-2 ${inputStyle}`}
                        />
                      </div>

                      <div className="flex gap-2">

                        <button
                          type="button"
                          onClick={() => handleUpdate(appliance.id)}
                          disabled={isBusy}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Save size={16} />
                          {isBusy ? 'Saving...' : 'Save'}
                        </button>

                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          disabled={isBusy}
                          className="flex items-center justify-center gap-2 rounded-lg border border-slate-500 px-3 py-2 hover:bg-slate-500/10 disabled:opacity-50"
                        >
                          <X size={16} />
                          Cancel
                        </button>

                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mb-4 flex items-start justify-between">
                        <div>
                          <h3 className="font-bold">
                            {appliance.appliance_name}
                          </h3>

                          <p className="mt-1 text-xs text-slate-400">
                            {appliance.category || 'Uncategorized'}
                          </p>
                        </div>

                        <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                          <Plug size={20} />
                        </span>
                      </div>

                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-400">
                            Wattage
                          </span>

                          <span className="font-semibold">
                            {appliance.wattage} W
                          </span>
                        </div>

                        <div className="flex justify-between">
                          <span className="text-slate-400">
                            Quantity
                          </span>

                          <span className="font-semibold">
                            {appliance.quantity}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 rounded-lg bg-emerald-500/10 p-3">
                        <div className="flex items-center gap-2 text-emerald-500">
                          <Zap size={16} />

                          <span className="text-xs font-medium">
                            Total Connected Load
                          </span>
                        </div>

                        <p className="mt-1 text-xl font-bold text-emerald-500">
                          {totalLoad.toLocaleString()} W
                        </p>
                      </div>

                      <p className="mt-3 text-xs text-slate-500">
                        Appliance ID: #{appliance.id}
                      </p>

                      <div className="mt-4 flex gap-2">

                        <button
                          type="button"
                          onClick={() => handleEdit(appliance)}
                          disabled={actionLoadingId !== null}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-500 px-3 py-2 text-sm text-blue-500 transition hover:bg-blue-500/10 disabled:opacity-50"
                        >
                          <Pencil size={15} />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(appliance)}
                          disabled={actionLoadingId !== null}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-500 px-3 py-2 text-sm text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                          {isBusy ? 'Deleting...' : 'Delete'}
                        </button>

                      </div>
                    </>
                  )}

                </div>
              )
            })}

          </div>
        </>
      )}

    </section>
  )
}

export default SavedAppliances
