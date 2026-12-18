
import { useEffect, useState } from 'react'
import { apiFetch } from '../api'

function AppliancesList() {
  const [appliances, setAppliances] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAppliances = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await apiFetch('/api/appliances')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to fetch appliances.')
      }

      const applianceList = Array.isArray(data)
        ? data
        : data.appliances || []

      setAppliances(applianceList)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAppliances()
  }, [])

  if (loading) {
    return (
      <div className="p-6">
        <p>Loading appliances...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <p className="text-red-500">{error}</p>

        <button
          onClick={fetchAppliances}
          className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-lg"
        >
          Try Again
        </button>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">

      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">
            My Appliances
          </h2>

          <p className="text-gray-500 mt-1">
            Manage your saved household appliances.
          </p>
        </div>

        <button
          onClick={fetchAppliances}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg"
        >
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">

        {appliances.length > 0 ? (
          appliances.map((appliance) => (
            <div
              key={appliance.id}
              className="border rounded-xl p-5 shadow-sm space-y-3"
            >
              <h3 className="text-lg font-semibold">
                {appliance.appliance_name}
              </h3>

              <p className="text-gray-500">
                {appliance.category || 'Uncategorized'}
              </p>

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
            </div>
          ))
        ) : (
          <div className="col-span-full border rounded-xl p-8 text-center">
            <h3 className="text-lg font-semibold">
              No Appliances Found
            </h3>

            <p className="text-gray-500 mt-2">
              Add an appliance using the Wattage Scanner.
            </p>
          </div>
        )}

      </div>

      <p className="text-sm text-gray-500">
        Total appliances: {appliances.length}
      </p>

    </div>
  )
}

export default AppliancesList
