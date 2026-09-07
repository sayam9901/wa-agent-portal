export function relativeTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const seconds = Math.round((Date.now() - date.getTime()) / 1000)

  if (seconds < 45) return 'just now'
  if (seconds < 90) return '1 min ago'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function clockTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

/** +91 98765 43210 style display for a digits-only wa_id. */
export function prettyNumber(waId: string): string {
  if (!waId) return ''
  if (waId.length <= 10) return `+${waId}`
  const country = waId.slice(0, waId.length - 10)
  const rest = waId.slice(-10)
  return `+${country} ${rest.slice(0, 5)} ${rest.slice(5)}`
}
