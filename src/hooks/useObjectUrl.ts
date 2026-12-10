import { useEffect, useState } from 'react'

export function useObjectUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      // Object URLs have to be created and revoked beside React's render.
      // oxlint-disable-next-line react/set-state-in-effect
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(blob)
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(next)
    return () => {
      URL.revokeObjectURL(next)
    }
  }, [blob])

  return url
}
