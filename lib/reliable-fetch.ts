type JsonRecord = Record<string, unknown>

type ReliableOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: JsonRecord
  attempts?: number
  timeoutMs?: number
  keepalive?: boolean
}

function wait(milliseconds: number) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds))
}

export function newClientRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function reliableJson<T>(url: string, options: ReliableOptions = {}): Promise<T> {
  const { method = 'GET', body, attempts = 3, timeoutMs = 20_000, keepalive = false } = options
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
        keepalive,
        cache: 'no-store',
        credentials: 'same-origin',
      })
      const data = await response.json().catch(() => ({})) as T & { error?: string }
      if (response.ok) return data
      const error = new Error(data.error || `保存失败（${response.status}）`)
      if (response.status < 500 || attempt === attempts - 1) throw error
      lastError = error
    } catch (error) {
      lastError = error
      if (attempt === attempts - 1) break
    } finally {
      window.clearTimeout(timeout)
    }
    await wait(500 * 2 ** attempt)
  }
  if (lastError instanceof DOMException && lastError.name === 'AbortError') throw new Error('网络响应超时，请稍后再试')
  if (lastError instanceof TypeError) throw new Error('手机网络不稳定，自动重试后仍未连接成功')
  throw lastError instanceof Error ? lastError : new Error('保存失败')
}

export function reliableJsonPost<T>(url: string, body: JsonRecord, attempts = 3): Promise<T> {
  return reliableJson<T>(url, { method: 'POST', body, attempts, timeoutMs: 15_000, keepalive: true })
}
