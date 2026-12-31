import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LIMIT_REACHED } from '../lib/api'

// Opens when an AI tool is refused because the free uses have run out
const LimitDialog = () => {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener(LIMIT_REACHED, show)
    return () => window.removeEventListener(LIMIT_REACHED, show)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="limit-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-2xl"
      >
        <h2 id="limit-title" className="text-lg font-bold text-gray-900">You have used all your free uses</h2>
        <p className="mt-2 text-sm text-gray-600">
          Upgrade to Premium to keep using the AI tools. Your saved creations are still available.
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex-1 cursor-pointer rounded-lg border border-gray-300 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Not now
          </button>
          <Link
            to="/ai/upgrade"
            onClick={() => setOpen(false)}
            className="flex-1 rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            See plans
          </Link>
        </div>
      </div>
    </div>
  )
}

export default LimitDialog
