import { useState } from 'react'
import { useCreationContent } from '../lib/useCreationContent'

const CreationImage = ({ creation, className }) => {
  const { content, failed } = useCreationContent(creation)
  const [broken, setBroken] = useState(false)

  if (failed || broken || content === '') {
    return <p className="p-4 text-sm text-gray-400">Image could not be loaded.</p>
  }
  if (!content) return <div className={`${className} min-h-40 animate-pulse bg-gray-700`} />
  return (
    <img
      src={content}
      alt={creation.prompt || 'Creation'}
      className={className}
      onError={() => setBroken(true)}
    />
  )
}

export default CreationImage
