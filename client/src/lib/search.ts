/** Case-insensitive substring match across any number of a row's fields, for client-side list search. */
export function matchesSearch(query: string, ...fields: (string | number | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return fields.some((f) => f !== null && f !== undefined && String(f).toLowerCase().includes(q))
}
