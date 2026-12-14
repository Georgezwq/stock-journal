'use client'
import { useCallback, useEffect, useState } from 'react'
import type { Profile } from '@/components/health/ProfileSelect'
import { reliableJson } from '@/lib/reliable-fetch'

export function useHealthProfile() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [profileId, setProfileIdState] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState('')

  const reloadProfiles = useCallback(async () => {
    setProfileLoading(true)
    setProfileError('')
    try {
      const data = await reliableJson<Profile[]>('/api/health-profiles')
      if (!Array.isArray(data)) throw new Error('人物列表格式异常')

      setProfiles(data)
      const saved = localStorage.getItem('healthProfileId')
      setProfileIdState(data.some((item: Profile) => item.id === saved) ? saved! : '')
    } catch (error) {
      setProfiles([])
      setProfileIdState('')
      setProfileError(error instanceof Error ? error.message : '人物列表加载失败')
    } finally {
      setProfileLoading(false)
    }
  }, [])

  useEffect(() => { void reloadProfiles() }, [reloadProfiles])
  useEffect(() => {
    const restore = () => { if (document.visibilityState === 'visible' && (profileError || !profiles.length)) void reloadProfiles() }
    window.addEventListener('pageshow', restore)
    document.addEventListener('visibilitychange', restore)
    return () => {
      window.removeEventListener('pageshow', restore)
      document.removeEventListener('visibilitychange', restore)
    }
  }, [profileError, profiles.length, reloadProfiles])

  function setProfileId(id: string) {
    localStorage.setItem('healthProfileId', id)
    setProfileIdState(id)
  }

  return { profiles, profileId, setProfileId, profileLoading, profileError, reloadProfiles }
}
