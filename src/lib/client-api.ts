type ApiErrorBody = {
  error?: string
  issues?: { field: string; message: string }[]
}

/** fetch + JSON with the API's validation errors flattened into one message. */
export async function api<T>(
  url: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const { json, ...rest } = init ?? {}
  const res = await fetch(url, {
    ...rest,
    headers:
      json !== undefined
        ? { 'Content-Type': 'application/json', ...(rest.headers ?? {}) }
        : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })

  if (res.status === 204) return undefined as T

  const body = (await res.json().catch(() => ({}))) as T & ApiErrorBody

  if (!res.ok) {
    const detail = body.issues?.map((i) => `${i.field}: ${i.message}`).join('; ')
    throw new Error(detail || body.error || `Request failed (${res.status})`)
  }
  return body
}
