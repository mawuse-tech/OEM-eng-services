export function formatTitleCase(value?: string | null): string {
  return (value ?? '').replace(/(^|[^\p{L}\p{M}\p{N}'’])\p{L}/gu, (word) =>
    word.toUpperCase(),
  )
}
