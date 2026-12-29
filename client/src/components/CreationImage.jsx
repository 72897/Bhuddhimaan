import { useEffect, useState } from 'react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'

// Lists leave out large inline images (content is null), so those are loaded here
const CreationImage = ({ creation, className }) => {
  const [src, setSrc] = useState(creation.content)
  const [failed, setFailed] = useState(false)
  const { getToken } = useAuth()

  useEffect(() => {
    if (creation.content) {
      setSrc(creation.content)
      return
    }
    let cancelled = false
    const load = async () => {
      try {
        const { data } = await axios.get(`/api/user/creations/${creation.id}/content`, {
          headers: { Authorization: `Bearer ${await getToken()}` },
        })
        if (!cancelled) setSrc(data.content)
      } catch {
        if (!cancelled) setFailed(true)
      }
    }
    load()
    return () => { cancelled = true }
  }, [creation.id, creation.content, getToken])

  if (failed) return <p className="p-4 text-sm text-gray-400">Image could not be loaded.</p>
  if (!src) return <div className={`${className} min-h-40 animate-pulse bg-gray-700`} />
  return (
    <img
      src={src}
      alt={creation.prompt || 'Creation'}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

export default CreationImage
