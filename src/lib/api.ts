export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    cache: 'no-store',
    headers:
      body instanceof FormData
        ? undefined
        : { 'Content-Type': 'application/json' },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok)
    throw new Error(result.error || 'The request could not be completed.')
  return result as T
}
export const displayDate = (value?: string) =>
  value
    ? new Date(value).toLocaleString('en-GH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—'
export const dateOnly = (value?: string) =>
  value ? new Date(value).toISOString().slice(0, 10) : ''
