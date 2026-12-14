'use client'
import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function HealthAccessPage() {
  const [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const router = useRouter()
  async function submit(event: FormEvent) { event.preventDefault(); setBusy(true); setError(''); const response = await fetch('/api/health-access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }); const data = await response.json(); if (!response.ok) { setError(data.error); setBusy(false); return } router.replace(new URLSearchParams(window.location.search).get('next') || '/health'); router.refresh() }
  return <main className="min-h-screen grid place-items-center bg-gray-50 p-5"><form onSubmit={submit} className="w-full max-w-sm bg-white border rounded-2xl shadow-sm p-6 space-y-4"><div><h1 className="text-xl font-bold">共享健康空间</h1><p className="text-sm text-gray-500 mt-1">输入一次共享密码，此设备会长期记住。</p></div><input autoFocus type="password" inputMode="numeric" value={password} onChange={event => setPassword(event.target.value)} className="w-full border rounded-lg px-3 py-3 text-base" placeholder="共享密码"/>{error && <p className="text-sm text-red-500">{error}</p>}<button disabled={busy || !password} className="w-full rounded-lg bg-emerald-600 text-white py-3 font-medium disabled:opacity-50">{busy ? '进入中…' : '进入健康空间'}</button></form></main>
}
