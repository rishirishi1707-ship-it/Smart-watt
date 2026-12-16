
import { useEffect, useRef, useState } from 'react'
import {
  Upload,
  X,
  Image as ImageIcon,
  ScanLine,
  CheckCircle,
  AlertCircle,
  RotateCcw,
} from 'lucide-react'

import { apiUrl } from '../api'

function WattageScanner({ darkMode = true }) {
  const fileInputRef = useRef(null)
  const previewUrlRef = useRef('')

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

  const mutedText = darkMode
    ? 'text-slate-400'
    : 'text-slate-500'

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [])

  // Decode HTML entities safely without rendering HTML.
  const decodeHtmlEntities = (value) => {
    const namedEntities = {
      amp: '&',
      nbsp: ' ',
      quot: '"',
      apos: "'",
      lt: '<',
      gt: '>',
    }

    return String(value || '').replace(
      /&(#x[0-9a-f]+|#\d+|amp|nbsp|quot|apos|lt|gt);/gi,
      (entity, code) => {
        if (code[0] === '#') {
          const isHex = code[1]?.toLowerCase() === 'x'
          const number = isHex
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10)

          if (
            Number.isInteger(number) &&
            number >= 0 &&
            number <= 0x10FFFF
          ) {
            try {
              return String.fromCodePoint(number)
            } catch {
              return entity
            }
          }

          return entity
        }

        return namedEntities[code.toLowerCase()] ?? entity
      }
    )
  }

  // Reset previous scan and saved data.
  const resetScanData = () => {
    setResult(null)
    setWattage('')
    setApplianceName('')
    setCategory('')
    setQuantity('1')
    setSavedAppliance(null)
    setError('')
    setSuccess('')
  }

  // Clear selected image.
  const clearImage = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = ''
    }

    setImage(null)
    setPreview('')
    resetScanData()

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Handle image selection.
  const handleImageChange = (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG or WEBP image.')
      event.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must not exceed 5 MB.')
      event.target.value = ''
      return
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
    }

    const imageUrl = URL.createObjectURL(file)

    previewUrlRef.current = imageUrl

    setImage(file)
    setPreview(imageUrl)
    resetScanData()
  }

  // Open file selector.
  const openFileSelector = () => {
    fileInputRef.current?.click()
  }

  // Scan appliance image.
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
        throw new Error(
          data.message || 'Image scanning failed.'
        )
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

  // Save confirmed appliance.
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
      setSuccess('Appliance saved successfully!')

      window.dispatchEvent(
        new Event('appliances-updated')
      )
    } catch (err) {
      setError(err.message || 'Unable to save appliance.')
    } finally {
      setSaving(false)
    }
  }

  // Clean OCR text and remove duplicate lines.
  const cleanExtractedText = () => {
    const lines = result?.extracted_text || []
    const uniqueLines = []
    const seen = new Set()

    const noisePattern = /^[\s\W_]+$/

    for (const line of lines) {
      let text = decodeHtmlEntities(line.text || '')
        .replace(/[*`]+/g, '')
        .replace(/[|_~=]+/g, ' ')
        .replace(/[^\w\s.,:()/-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()

      if (!text || noisePattern.test(text)) continue
      if (text.length < 3) continue

      const normalized = text.toLowerCase()

      if (seen.has(normalized)) continue

      seen.add(normalized)

      uniqueLines.push({
        text,
        confidence: line.confidence,
      })
    }

    return uniqueLines
  }

  const extractedLines = cleanExtractedText()

  // Find a matching OCR line.
  const getMatchingLine = (pattern) => {
    return extractedLines.find((line) =>
      pattern.test(line.text)
    )?.text || ''
  }

  // Extract only the useful value from an OCR line.
  const extractValue = (pattern, valuePattern) => {
    const line = getMatchingLine(pattern)

    if (!line) return null

    const match = line.match(valuePattern)

    return match ? match[1].trim() : line
  }

  // Identify useful appliance information.
  const brandLine = getMatchingLine(
    /\b(bajaj|havells|orient|crompton|usha|atomberg|philips|whirlpool|samsung|lg)\b/i
  )

  const modelValue = extractValue(
    /\bmodel\b/i,
    /model(?:\s*no\.?)?\s*[:\-]?\s*(.+)/i
  )

  const voltageValue = extractValue(
    /\bvoltage\b/i,
    /(\d+(?:\.\d+)?\s*V(?:\s*[~\-]\s*\d+(?:\.\d+)?\s*Hz)?)/i
  )

  const frequencyValue = extractValue(
    /\bHz\b/i,
    /(\d+(?:\.\d+)?\s*Hz)/i
  )

  const speedValue = extractValue(
    /\bRPM\b/i,
    /(\d+(?:\.\d+)?\s*RPM)/i
  )

  const sweepValue = extractValue(
    /\bmm\b/i,
    /(\d+(?:\.\d+)?\s*mm(?:\s*\([^)]*\))?)/i
  )

  const applianceDetails = [
    {
      label: 'Brand',
      value: brandLine
        ? brandLine.match(
            /\b(bajaj|havells|orient|crompton|usha|atomberg|philips|whirlpool|samsung|lg)\b/i
          )?.[0]
        : null,
    },
    {
      label: 'Model',
      value: modelValue,
    },
    {
      label: 'Rated Power',
      value: wattage ? `${wattage} W` : null,
    },
    {
      label: 'Voltage',
      value: voltageValue,
    },
    {
      label: 'Frequency',
      value: frequencyValue,
    },
    {
      label: 'Speed',
      value: speedValue,
    },
    {
      label: 'Sweep',
      value: sweepValue,
    },
  ].filter((item) => item.value)

  return (
    <div
      className={`mx-auto max-w-3xl space-y-6 rounded-xl border p-6 ${cardStyle}`}
    >
      {/* Heading */}
      <div>
        <div className="flex items-center gap-3">
          <ScanLine className="h-7 w-7 text-blue-500" />

          <h2 className="text-2xl font-bold">
            Appliance Wattage Scanner
          </h2>
        </div>

        <p className={`mt-2 text-sm ${mutedText}`}>
          Upload an appliance rating label to detect and save
          its wattage.
        </p>
      </div>

      {/* Image Upload */}
      <div
        className={`space-y-4 rounded-xl border-2 border-dashed p-6 ${
          darkMode ? 'border-slate-600' : 'border-slate-300'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          className="hidden"
        />

        {!preview ? (
          <button
            type="button"
            onClick={openFileSelector}
            className={`flex w-full flex-col items-center justify-center gap-3 rounded-lg p-8 transition ${
              darkMode
                ? 'hover:bg-slate-900'
                : 'hover:bg-slate-50'
            }`}
          >
            <Upload className="h-10 w-10 text-blue-500" />

            <span className="font-semibold">
              Select Appliance Image
            </span>

            <span className={`text-sm ${mutedText}`}>
              JPG, PNG or WEBP · Maximum 5 MB
            </span>
          </button>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-blue-500" />

                <span className="text-sm font-medium">
                  Selected Image
                </span>
              </div>

              <button
                type="button"
                onClick={clearImage}
                disabled={loading || saving}
                className="flex items-center gap-2 rounded-lg border border-red-500/50 px-3 py-2 text-sm text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
              >
                <X size={16} />
                Cancel Image
              </button>
            </div>

            <img
              src={preview}
              alt="Selected appliance rating label"
              className="mx-auto max-h-72 rounded-lg object-contain"
            />

            <p className={`break-all text-center text-xs ${mutedText}`}>
              {image?.name}
            </p>

            <button
              type="button"
              onClick={openFileSelector}
              disabled={loading || saving}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-500 px-4 py-3 text-blue-500 transition hover:bg-blue-500/10 disabled:opacity-50"
            >
              <RotateCcw size={16} />
              Choose Another Image
            </button>
          </div>
        )}

        {/* Scan Button */}
        <button
          type="button"
          onClick={handleScan}
          disabled={!image || loading || saving}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ScanLine size={18} />
          {loading ? 'Scanning Image...' : 'Scan Wattage'}
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Success Message */}
      {success && (
        <div className="flex items-center gap-2 rounded-lg bg-green-500/10 p-3 text-sm text-green-500">
          <CheckCircle size={18} />
          {success}
        </div>
      )}

      {/* Scan Results */}
      {result && (
        <div className={`space-y-5 rounded-xl border p-5 ${cardStyle}`}>
          <h3 className="text-xl font-semibold">
            Scan Results
          </h3>

          {/* Wattage Result */}
          {result.wattage_candidates?.length > 0 ? (
            <div className="rounded-xl border border-green-500/40 bg-green-500/10 p-4">
              <p className="text-sm text-green-600">
                Detected Wattage
              </p>

              <p className="mt-1 text-3xl font-bold text-green-500">
                {result.wattage_candidates[0].wattage} W
              </p>

              <p className={`mt-1 text-xs ${mutedText}`}>
                Please verify this value against the actual label.
              </p>
            </div>
          ) : (
            <p className="rounded-lg bg-orange-500/10 p-3 text-sm text-orange-500">
              No wattage value detected. Please try a clearer image.
            </p>
          )}

          {/* Extracted Appliance Details */}
          {applianceDetails.length > 0 && (
            <div
              className={`rounded-xl border p-4 ${
                darkMode ? 'border-slate-700' : 'border-slate-200'
              }`}
            >
              <h4 className="mb-3 font-semibold">
                Extracted Appliance Details
              </h4>

              <div className="space-y-3">
                {applianceDetails.map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-wrap justify-between gap-2 border-b border-slate-500/20 pb-2 last:border-0 last:pb-0"
                  >
                    <span className={mutedText}>
                      {item.label}
                    </span>

                    <span className="text-right font-medium">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirm Appliance Details */}
          {result.wattage_candidates?.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-semibold">
                Confirm Appliance Details
              </h4>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Appliance Name
                </label>

                <input
                  type="text"
                  value={applianceName}
                  onChange={(e) => setApplianceName(e.target.value)}
                  placeholder="Example: Ceiling Fan"
                  className={`w-full rounded-lg border p-3 ${inputStyle}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Category
                </label>

                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Example: Cooling"
                  className={`w-full rounded-lg border p-3 ${inputStyle}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Wattage (W)
                </label>

                <input
                  type="number"
                  min="1"
                  max="20000"
                  step="0.01"
                  value={wattage}
                  onChange={(e) => setWattage(e.target.value)}
                  className={`w-full rounded-lg border p-3 ${inputStyle}`}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Quantity
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={`w-full rounded-lg border p-3 ${inputStyle}`}
                />
              </div>

              <p className={`text-sm ${mutedText}`}>
                Please verify the detected wattage before saving.
              </p>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="w-full rounded-lg bg-green-600 px-6 py-3 font-semibold text-white transition hover:bg-green-700 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Confirm & Save Appliance'}
              </button>

              {/* Saved Appliance Details */}
              {savedAppliance && (
                <div className="space-y-3 rounded-xl border border-green-500 bg-green-500/10 p-5">
                  <h3 className="flex items-center gap-2 text-lg font-bold text-green-500">
                    <CheckCircle size={20} />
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
          )}
        </div>
      )}
    </div>
  )
}

export default WattageScanner
