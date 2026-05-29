// Thin API client for the backend. Uses a relative base by default so the Vite
// dev proxy (and the nginx prod proxy) can forward `/api` to FastAPI.
const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

async function parseError(res) {
  try {
    const data = await res.json()
    return data.detail || `Request failed (${res.status})`
  } catch {
    return `Request failed (${res.status})`
  }
}

export async function uploadPdf(file) {
  const form = new FormData()
  form.append('file', file)

  const res = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}

export async function askQuestion(documentId, question) {
  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ document_id: documentId, question }),
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}

export async function summarizeDocument(documentId) {
  const res = await fetch(`${API_BASE}/api/summarize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ document_id: documentId }),
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/api/health`)
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}
