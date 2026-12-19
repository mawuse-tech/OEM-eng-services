'use client'
import { useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/api'
export function useRemote<T>(path: string | null) {
  const [data, setData] = useState<T>(),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((v) => v + 1), [])
  useEffect(() => {
    let current = true
    if (!path) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    api<T>(path)
      .then((value) => {
        if (current) setData(value)
      })
      .catch((error) => {
        if (current) setError(error.message)
      })
      .finally(() => {
        if (current) setLoading(false)
      })
    return () => {
      current = false
    }
  }, [path, revision])
  return { data, error, loading, reload }
}
