
import { useState } from 'react'
import { apiUrl } from '../api'

function WattageScanner({ darkMode = true }) {
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [result, setResult] = useState(null)
  const [wattage, setWattage] = useState('')
  const [applianceName, setApplianceName] = useState('')
  const [category, setCategory] = useState('')
  const [quantity, setQuantity] = useState('1')

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [savedAppliance, setSavedAppliance] = useState(null)

  const cardStyle = darkMode
    ? 'bg-slate-950 border-slate-700 text-white'
    : 'bg-white border-slate-200 text-slate-900'

  const inputStyle = darkMode
    ? 'bg-slate-900 border-slate-600 text-white'
    : 'bg-white border-slate-300 text-slate-900'

  // Handle image selection
  const handleImageChange = (event) => {
    const file = event.target.files?.[0]

    setResult(null)
    setWattage('')
    setApplianceName('')
    setCategory('')
    setQuantity('1')
    setSavedAppliance(null)
    setError('')
    setSuccess('')

    if (!file) return

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG or WEBP image.')
      setImage(null)
      setPreview('')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must not exceed 5 MB.')
      setImage(null)
      setPreview('')
      return
    }

    setImage(file)
    setPreview(URL.createObjectURL(file))
  }

  // Scan appliance image
  const handleScan = async () => {
    if (!image) {
      setError('Please select an appliance image.')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')
    setResult(null)
    setSavedAppliance(null)
    setWattage('')

    try {
      const formData = new FormData()
      formData.append('image', image)

      const response = await fetch(
        apiUrl('/api/appliances/scan-wattage'),
        {
          method: 'POST',
          body: formData,
        }
      )

      const data = await response.json()

      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Image scanning failed.')
      }

      setResult(data)

      if (data.wattage_candidates?.length > 0) {
        setWattage(
          String(data.wattage_candidates[0].wattage)
        )
      }

    } catch (err) {
      setError(err.message || 'Unable to scan image.')
    } finally {
      setLoading(false)
    }
  }

  // Save confirmed appliance
  const handleSave = async () => {
    const parsedWattage = Number(wattage)
    const parsedQuantity = Number(quantity)

    if (!applianceName.trim()) {
      setError('Please enter the appliance name.')
      return
    }

    if (!category.trim()) {
      setError('Please enter the appliance category.')
      return
    }

    if (
      !Number.isFinite(parsedWattage) ||
      parsedWattage < 1 ||
      parsedWattage > 20000
    ) {
      setError('Enter a valid wattage between 1 and 20000.')
      return
    }

    if (
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1
    ) {
      setError('Enter a valid quantity.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')
    setSavedAppliance(null)

    try {
      const response = await fetch(apiUrl('/api/appliances'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: 1,
          appliance_name: applianceName.trim(),
          category: category.trim(),
          wattage: parsedWattage,
          quantity: parsedQuantity,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to save appliance.'
        )
      }

      const savedDetails = {
        appliance_name: applianceName.trim(),
        category: category.trim(),
        wattage: parsedWattage,
        quantity: parsedQuantity,
      }

      setSavedAppliance(savedDetails)
      setSuccess('Appliance saved successfully to PostgreSQL!')

      // Automatically refresh Saved Appliances
      window.dispatchEvent(
        new Event('appliances-updated')
      )

    } catch (err) {
      setError(err.message || 'Unable to save appliance.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`mx-auto max-w-3xl space-y-6 rounded-xl p-6 ${cardStyle}`}>

      {/* Heading */}
      <div>
        <h2 className="text-2xl font-bold">
          Appliance Wattage Scanner
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Upload an appliance rating label to detect and
          save its wattage.
        </p>
      </div>

      {/* Image Upload */}
      <div className={`space-y-4 rounded-xl border-2 border-dashed p-6 ${darkMode ? 'border-slate-600' : 'border-slate-300'}`}>

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          className="w-full text-sm"
        />

        {preview && (
          <img
            src={preview}
            alt="Appliance rating label"
            className="max-h-64 rounded-lg object-contain"
          />
        )}

        <button
          type="button"
          onClick={handleScan}
          disabled={!image || loading}
          className="rounded-lg bg-blue-600 px-6 py-3 text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Scanning...' : 'Scan Wattage'}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg bg-red-500/10 p-3 text-red-500">
          {error}
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div className="rounded-lg bg-green-500/10 p-3 text-green-500">
          {success}
        </div>
      )}

      {/* Scan Results */}
      {result && (
        <div className={`space-y-4 rounded-xl border p-5 ${cardStyle}`}>

          <h3 className="text-xl font-semibold">
            Scan Results
          </h3>

          <p className="text-sm text-slate-400">
            {result.message}
          </p>

          {result.wattage_candidates?.length > 0 ? (
            <>
              <div className="space-y-3">

                <h4 className="font-semibold">
                  Confirm Appliance Details
                </h4>

                {/* Appliance Name */}
                <div>
                  <label className="mb-1 block font-medium">
                    Appliance Name
                  </label>

                  <input
                    type="text"
                    value={applianceName}
                    onChange={(e) =>
                      setApplianceName(e.target.value)
                    }
                    placeholder="Example: Ceiling Fan"
                    className={`w-full rounded-lg border p-3 ${inputStyle}`}
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="mb-1 block font-medium">
                    Category
                  </label>

                  <input
                    type="text"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value)
                    }
                    placeholder="Example: Cooling"
                    className={`w-full rounded-lg border p-3 ${inputStyle}`}
                  />
                </div>

                {/* Wattage */}
                <div>
                  <label className="mb-1 block font-medium">
                    Wattage (W)
                  </label>

                  <input
                    type="number"
                    min="1"
                    max="20000"
                    step="0.01"
                    value={wattage}
                    onChange={(e) =>
                      setWattage(e.target.value)
                    }
                    className={`w-full rounded-lg border p-3 ${inputStyle}`}
                  />
                </div>

                {/* Quantity */}
                <div>
                  <label className="mb-1 block font-medium">
                    Quantity
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(e.target.value)
                    }
                    className={`w-full rounded-lg border p-3 ${inputStyle}`}
                  />
                </div>

                <p className="text-sm text-slate-400">
                  Please verify the detected wattage against
                  the actual appliance rating label.
                </p>

                {/* Save Button */}
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-lg bg-green-600 px-6 py-3 text-white transition hover:bg-green-700 disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : 'Confirm & Save Appliance'}
                </button>

                {/* Saved Appliance Details */}
                {savedAppliance && (
                  <div className="mt-5 space-y-3 rounded-xl border border-green-500 bg-green-500/10 p-5">

                    <h3 className="text-lg font-bold text-green-500">
                      Appliance Saved Successfully!
                    </h3>

                    <div className="space-y-2 border-t border-green-500/30 pt-3">

                      <p>
                        <strong>Appliance:</strong>{' '}
                        {savedAppliance.appliance_name}
                      </p>

                      <p>
                        <strong>Category:</strong>{' '}
                        {savedAppliance.category}
                      </p>

                      <p>
                        <strong>Wattage:</strong>{' '}
                        {savedAppliance.wattage} W
                      </p>

                      <p>
                        <strong>Quantity:</strong>{' '}
                        {savedAppliance.quantity}
                      </p>

                      <p className="text-lg font-bold">
                        Total Connected Load:{' '}
                        {(
                          savedAppliance.wattage *
                          savedAppliance.quantity
                        ).toFixed(2)} W
                      </p>

                    </div>
                  </div>
                )}

              </div>
            </>
          ) : (
            <p className="text-orange-500">
              No wattage detected. Please try a clearer image.
            </p>
          )}

          {/* Extracted OCR Text */}
          <div className="border-t border-slate-500/20 pt-4">

            <h4 className="mb-2 font-semibold">
              Extracted Text
            </h4>

            <ul className="space-y-2 text-sm">
              {result.extracted_text?.map((line, index) => (
                <li key={index}>
                  {line.text}

                  <span className="text-slate-400">
                    {' '}
                    ({Math.round(line.confidence * 100)}%)
                  </span>
                </li>
              ))}
            </ul>

          </div>

        </div>
      )}

    </div>
  )
}

export default WattageScanner
