
import { useEffect, useState } from 'react'
import { apiFetch } from '../api'

const initialForm = {
  appliance_name: '',
  category: '',
  wattage: '',
  quantity: '1',
}

export default function ApplianceList() {
  const [appliances, setAppliances] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [editingId, setEditingId] = useState(null)

  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const fetchAppliances = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await apiFetch('/api/appliances')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to fetch appliances.'
        )
      }

      setAppliances(
        Array.isArray(data)
          ? data
          : data.appliances || []
      )
    } catch (err) {
      setError(err.message || 'Unable to fetch appliances.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAppliances()
  }, [])

  const handleInputChange = (event) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  const resetForm = () => {
    setForm(initialForm)
    setEditingId(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setError('')
    setSuccess('')

    if (!form.appliance_name.trim()) {
      setError('Please enter an appliance name.')
      return
    }

    if (!form.wattage || Number(form.wattage) <= 0) {
      setError('Please enter a valid wattage.')
      return
    }

    if (
      !Number.isInteger(Number(form.quantity)) ||
      Number(form.quantity) < 1
    ) {
      setError('Quantity must be a positive whole number.')
      return
    }

    const payload = {
      appliance_name: form.appliance_name.trim(),
      category: form.category.trim(),
      wattage: Number(form.wattage),
      quantity: Number(form.quantity),
    }

    try {
      setSaving(true)

      const url = editingId
        ? `/api/appliances/${editingId}`
        : '/api/appliances'

      const response = await apiFetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Unable to save appliance.'
        )
      }

      setSuccess(
        editingId
          ? 'Appliance updated successfully.'
          : 'Appliance added successfully.'
      )

      resetForm()
      await fetchAppliances()
    } catch (err) {
      setError(err.message || 'Unable to save appliance.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (appliance) => {
    setEditingId(appliance.id)

    setForm({
      appliance_name: appliance.appliance_name || '',
      category: appliance.category || '',
      wattage: String(appliance.wattage ?? ''),
      quantity: String(appliance.quantity ?? 1),
    })

    setError('')
    setSuccess('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  const handleDelete = async (appliance) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${appliance.appliance_name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      setDeletingId(appliance.id)

      const response = await apiFetch(
        `/api/appliances/${appliance.id}`,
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
        resetForm()
      }

      setSuccess('Appliance deleted successfully.')
      await fetchAppliances()
    } catch (err) {
      setError(err.message || 'Unable to delete appliance.')
    } finally {
      setDeletingId(null)
    }
  }

  const totalLoad = appliances.reduce(
    (total, appliance) =>
      total +
      Number(appliance.wattage || 0) *
      Number(appliance.quantity || 0),
    0
  )

  if (loading) {
    return (
      <div className="p-6">
        <p>Loading appliances...</p>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">

      {/* HEADER */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold">
            My Appliances
          </h2>

          <p className="text-gray-500 mt-1">
            Manage your saved household appliances.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAppliances}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* SUCCESS AND ERROR MESSAGES */}
      {error && (
        <div className="p-3 rounded-lg bg-red-100 text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3 rounded-lg bg-green-100 text-green-700">
          {success}
        </div>
      )}

      {/* CREATE / UPDATE FORM */}
      <section className="border rounded-xl p-5 space-y-4">
        <h3 className="text-xl font-semibold">
          {editingId ? 'Edit Appliance' : 'Add New Appliance'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">

          <div>
            <label className="block mb-1 font-medium">
              Appliance Name
            </label>

            <input
              type="text"
              name="appliance_name"
              value={form.appliance_name}
              onChange={handleInputChange}
              maxLength={100}
              placeholder="Example: Ceiling Fan"
              required
              className="w-full border rounded-lg p-3 bg-transparent"
            />
          </div>

          <div>
            <label className="block mb-1 font-medium">
              Category
            </label>

            <input
              type="text"
              name="category"
              value={form.category}
              onChange={handleInputChange}
              maxLength={50}
              placeholder="Example: Cooling"
              className="w-full border rounded-lg p-3 bg-transparent"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            <div>
              <label className="block mb-1 font-medium">
                Wattage (W)
              </label>

              <input
                type="number"
                name="wattage"
                value={form.wattage}
                onChange={handleInputChange}
                min="0.01"
                step="any"
                required
                placeholder="75"
                className="w-full border rounded-lg p-3 bg-transparent"
              />
            </div>

            <div>
              <label className="block mb-1 font-medium">
                Quantity
              </label>

              <input
                type="number"
                name="quantity"
                value={form.quantity}
                onChange={handleInputChange}
                min="1"
                step="1"
                required
                className="w-full border rounded-lg p-3 bg-transparent"
              />
            </div>

          </div>

          <div className="flex flex-wrap gap-3">

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : editingId
                  ? 'Update Appliance'
                  : 'Add Appliance'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="px-5 py-2.5 border rounded-lg"
              >
                Cancel
              </button>
            )}

          </div>
        </form>
      </section>

      {/* SUMMARY */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        <div className="border rounded-xl p-5">
          <p className="text-gray-500">
            Total Appliances
          </p>

          <h3 className="text-2xl font-bold mt-2">
            {appliances.length}
          </h3>
        </div>

        <div className="border rounded-xl p-5">
          <p className="text-gray-500">
            Combined Connected Load
          </p>

          <h3 className="text-2xl font-bold mt-2">
            {totalLoad.toFixed(2)} W
          </h3>
        </div>

      </section>

      {/* APPLIANCE LIST */}
      <section>
        <h3 className="text-xl font-semibold mb-4">
          Saved Appliances
        </h3>

        {appliances.length === 0 ? (
          <div className="border rounded-xl p-8 text-center">
            <h3 className="text-lg font-semibold">
              No Appliances Found
            </h3>

            <p className="text-gray-500 mt-2">
              Add your first appliance using the form above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

            {appliances.map((appliance) => (
              <div
                key={appliance.id}
                className="border rounded-xl p-5 shadow-sm space-y-3"
              >
                <div>
                  <h3 className="text-lg font-semibold">
                    {appliance.appliance_name}
                  </h3>

                  <p className="text-gray-500">
                    {appliance.category || 'Uncategorized'}
                  </p>
                </div>

                <div className="border-t pt-3 space-y-2">
                  <p>
                    <strong>Wattage:</strong>{' '}
                    {appliance.wattage} W
                  </p>

                  <p>
                    <strong>Quantity:</strong>{' '}
                    {appliance.quantity}
                  </p>

                  <p className="font-semibold text-blue-600">
                    Total Load:{' '}
                    {(
                      Number(appliance.wattage) *
                      Number(appliance.quantity)
                    ).toFixed(2)} W
                  </p>
                </div>

                <div className="flex gap-2 pt-2">

                  <button
                    type="button"
                    onClick={() => handleEdit(appliance)}
                    className="flex-1 px-3 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(appliance)}
                    disabled={deletingId === appliance.id}
                    className="flex-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                  >
                    {deletingId === appliance.id
                      ? 'Deleting...'
                      : 'Delete'}
                  </button>

                </div>
              </div>
            ))}

          </div>
        )}
      </section>

    </div>
  )
}
