import { useEffect, useState } from 'react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'

// Lists leave out long content (content is null), so it is loaded here when needed
export const useCreationContent = (creation, enabled = true) => {
  const [loaded, setLoaded] = useState(null)
  const [failed, setFailed] = useState(false)
  const { getToken } = useAuth()
  const missing = enabled && creation.content === null && loaded === null

  useEffect(() => {
    if (!missing) return
    let cancelled = false
    const load = async () => {
      setFailed(false)
      try {
        const { data } = await axios.get(`/api/user/creations/${creation.id}/content`, {
          headers: { Authorization: `Bearer ${await getToken()}` },
        })
        if (!cancelled) setLoaded(data.content ?? '')
      } catch {
        if (!cancelled) setFailed(true)
      }
    }
    load()
    return () => { cancelled = true }
  }, [missing, creation.id, getToken])

  return { content: creation.content ?? loaded, failed }
}
