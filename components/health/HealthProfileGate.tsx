'use client'

import { RefreshCw, UserRound } from 'lucide-react'
import type { Profile } from './ProfileSelect'

type Props = {
  profiles: Profile[]
  profileId: string
  loading: boolean
  error: string
  onSelect: (id: string) => void
  onRetry: () => void
}

export default function HealthProfileGate({ profiles, profileId, loading, error, onSelect, onRetry }: Props) {
  // A saved profile is restored during loading; keep the gate hidden to avoid a flash.
  if (profileId || loading) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="profile-gate-title">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-full bg-blue-50 p-2.5 text-blue-600"><UserRound className="h-6 w-6" /></div>
          <div>
            <h2 id="profile-gate-title" className="text-lg font-bold text-gray-900">先选择记录人物</h2>
            <p className="mt-0.5 text-sm text-gray-500">选择后会留在当前页面，并自动加载对应记录。</p>
          </div>
        </div>

        {error ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
            <button type="button" onClick={onRetry} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 font-medium text-white">
              <RefreshCw className="h-4 w-4" />重新加载
            </button>
          </div>
        ) : profiles.length ? (
          <div className="space-y-2">
            {profiles.map(profile => (
              <button key={profile.id} type="button" onClick={() => onSelect(profile.id)} className="flex w-full items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-left font-medium text-gray-800 transition-colors hover:border-blue-400 hover:bg-blue-50 active:bg-blue-100">
                <span>{profile.name}</span><span className="text-sm text-blue-600">选择</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">当前没有可选择的人物。</p>
            <button type="button" onClick={onRetry} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 py-3 font-medium text-white">
              <RefreshCw className="h-4 w-4" />重新加载
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
