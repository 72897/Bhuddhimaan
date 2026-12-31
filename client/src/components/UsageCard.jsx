import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import { Link, useLocation } from 'react-router-dom'
import { USAGE_CHANGED } from '../lib/api'

// Shows free users how many AI generations they have left
const UsageCard = ({ onNavigate }) => {
  const [usage, setUsage] = useState(null)
  const { getToken } = useAuth()
  const { pathname } = useLocation()

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/user/usage', {
        headers: { Authorization: `Bearer ${await getToken()}` },
      })
      setUsage(data)
    } catch (error) {
      console.error('Failed to load usage:', error)
    }
  }, [getToken])

  // Also reloads on navigation, so the card disappears after upgrading
  useEffect(() => {
    load()
  }, [load, pathname])

  useEffect(() => {
    window.addEventListener(USAGE_CHANGED, load)
    return () => window.removeEventListener(USAGE_CHANGED, load)
  }, [load])

  if (!usage?.limit) return null
  const left = usage.limit - usage.used

  return (
    <div className="mb-5 short:mb-3 rounded-lg border border-gray-700 bg-gray-800 p-3 text-white">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">
          {left > 0 ? `${left} of ${usage.limit} free uses left` : 'No free uses left'}
        </p>
        <Link
          to="/ai/upgrade"
          onClick={onNavigate}
          className="shrink-0 rounded-md bg-blue-600 px-2 py-1 text-xs font-semibold hover:bg-blue-700"
        >
          Upgrade
        </Link>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-700">
        <div
          className={`h-full rounded-full ${left <= 2 ? 'bg-red-500' : 'bg-blue-500'}`}
          style={{ width: `${(usage.used / usage.limit) * 100}%` }}
        />
      </div>
    </div>
  )
}

export default UsageCard
