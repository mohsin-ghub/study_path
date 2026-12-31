import type { Plan } from './types'

export async function api<T = Plan>(path: string, key?: string, body?: object, method?: string): Promise<T> {
  const form = body instanceof FormData
  const response = await fetch('/api/' + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      ...(key ? { 'X-Plan-Key': key } : {}),
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ? body : JSON.stringify(body),
  })
  if (!response.ok) {
    const { detail } = await response.json().catch(() => ({}))
    if (response.status === 404 && key) localStorage.removeItem('study-path-key')
    throw new Error(Array.isArray(detail) ? detail[0].msg : detail || 'Cannot reach Study Path. Check the API server.')
  }
  return response.json()
}

export async function uploadNotes(file: File) {
  const form = new FormData()
  form.append('file', file)
  return (await api<{text:string}>(file.type.startsWith('image/') ? 'upload-image' : 'upload-notes', undefined, form)).text
}
