'use client'

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, ChevronUp, Dumbbell, Flame, Loader2, Save, Trash2 } from 'lucide-react'
import { Brush, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import toast from 'react-hot-toast'
import ProfileSelect from '@/components/health/ProfileSelect'
import HealthProfileGate from '@/components/health/HealthProfileGate'
import { useHealthProfile } from '@/hooks/useHealthProfile'
import { newClientRequestId, reliableJsonPost } from '@/lib/reliable-fetch'
import WeeklyTrainingPlan from './WeeklyTrainingPlan'

type ExerciseType = 'pushups' | 'squats' | 'underLegClap' | 'highKneeUnderLegClap' | 'heavyBagPunch' | 'ammoCanLift10' | 'farmerCarry20' | 'suitcaseCarry10' | 'abwheel' | 'halfAbwheel' | 'dumbbellCurl5' | 'dumbbellCurl10' | 'dumbbellReverseFly5' | 'dumbbellReverseFly10' | 'dumbbellFloorFly5' | 'dumbbellFloorFly10' | 'dumbbellFloorPress5' | 'dumbbellFloorPress10' | 'dumbbellOverheadTriceps5' | 'dumbbellOverheadTriceps10' | 'oneArmDumbbellRow5' | 'oneArmDumbbellRow10' | 'hammerCurl5' | 'hammerCurl10' | 'seatedDumbbellPress5' | 'seatedDumbbellPress10' | 'lateralRaise5' | 'lateralRaise10' | 'seatedReverseFly5' | 'seatedReverseFly10' | 'deadBug' | 'gluteBridge' | 'sideLegRaise' | 'seatedSquat' | 'seatedKneeExtension' | 'birdDog' | 'powerTwister30' | 'plank' | 'run1k' | 'run2k' | 'run3k' | 'run5k' | 'run10k' | 'runCustom' | 'runWalk1km' | 'situps' | 'pullups' | 'pullupsOverhand' | 'burpees' | 'jumpingjacks' | 'crossKneeTouch' | 'kneePressDown' | 'singleLegGluteBridge' | 'wallSit'
type ExerciseSet = { id: string; count: number; exerciseType: ExerciseType; value: number | null; calories: number | null; recordedAt: string }
type Exercise = { id: string; date: string; pushups: number | null; sets: ExerciseSet[] }
type ExerciseSaveResult = Exercise & { incremental?: boolean }
type ExerciseOption = { type: ExerciseType; icon: string; name: string; unit: string; hint: string }

const options: ExerciseOption[] = [
  { type: 'pushups', icon: '💪', name: '俯卧撑', unit: '个', hint: '约 0.35 kcal/个' },
  { type: 'pullupsOverhand', icon: '🏋️', name: '引体向上（正手）', unit: '个', hint: '约 1 kcal/个' },
  { type: 'pullups', icon: '🏋️', name: '引体向上（反手）', unit: '个', hint: '约 1 kcal/个' },
  { type: 'plank', icon: '⏱️', name: '平板支撑', unit: '时长', hint: '约 4 kcal/分钟（70kg）' },
  { type: 'heavyBagPunch', icon: '🥊', name: '重拳击打沙袋', unit: '拳', hint: '约 0.15 kcal/拳，每次明显发力击中沙袋记 1 拳' },
  { type: 'ammoCanLift10', icon: '📦', name: '弹药箱推举（10kg替代）', unit: '次', hint: '从胸前推至头顶锁定，再降回胸前记 1 次；不是静止举着' },
  { type: 'farmerCarry20', icon: '🧳', name: '农夫行走（双手各10kg）', unit: '分钟', hint: '约 6 kcal/分钟，双手各提 10kg 自然行走' },
  { type: 'suitcaseCarry10', icon: '💼', name: '单臂提重行走（10kg）', unit: '分钟', hint: '约 5 kcal/分钟，左右侧用时合计记录' },
  { type: 'abwheel', icon: '🔘', name: '健腹轮', unit: '个', hint: '约 0.5 kcal/个' },
  { type: 'halfAbwheel', icon: '◐', name: '半程健腹轮', unit: '个', hint: '约 0.3 kcal/个' },
  { type: 'dumbbellCurl5', icon: '🏋️', name: '5 公斤哑铃弯举', unit: '次', hint: '约 0.12 kcal/次，单手完整弯举 1 次就记 1 次' },
  { type: 'dumbbellCurl10', icon: '🏋️', name: '10 公斤哑铃弯举', unit: '次', hint: '约 0.18 kcal/次，单手完整弯举 1 次就记 1 次' },
  { type: 'dumbbellReverseFly5', icon: '🦅', name: '站姿哑铃反向飞鸟（双手各5kg）', unit: '次', hint: '约 0.25 kcal/次，双臂打开后回到起始位置记 1 次' },
  { type: 'dumbbellReverseFly10', icon: '🦅', name: '站姿哑铃反向飞鸟（双手各10kg）', unit: '次', hint: '约 0.4 kcal/次，双臂打开后回到起始位置记 1 次' },
  { type: 'dumbbellFloorPress5', icon: '🏋️', name: '哑铃地板卧推（双手各5kg）', unit: '次', hint: '约 0.28 kcal/次，双手同时完成一次记 1 次' },
  { type: 'dumbbellFloorPress10', icon: '🏋️', name: '哑铃地板卧推（双手各10kg）', unit: '次', hint: '约 0.42 kcal/次，双手同时完成一次记 1 次' },
  { type: 'oneArmDumbbellRow5', icon: '🚣', name: '单臂哑铃划船（5kg）', unit: '次', hint: '约 0.16 kcal/次，单侧完成一次记 1 次' },
  { type: 'oneArmDumbbellRow10', icon: '🚣', name: '单臂哑铃划船（10kg）', unit: '次', hint: '约 0.24 kcal/次，单侧完成一次记 1 次' },
  { type: 'hammerCurl5', icon: '🔨', name: '锤式弯举（5kg）', unit: '次', hint: '约 0.14 kcal/次，单手完成一次记 1 次' },
  { type: 'hammerCurl10', icon: '🔨', name: '锤式弯举（10kg）', unit: '次', hint: '约 0.21 kcal/次，单手完成一次记 1 次' },
  { type: 'seatedDumbbellPress5', icon: '⬆️', name: '坐姿哑铃推举（双手各5kg）', unit: '次', hint: '约 0.25 kcal/次' },
  { type: 'seatedDumbbellPress10', icon: '⬆️', name: '坐姿哑铃推举（双手各10kg）', unit: '次', hint: '约 0.38 kcal/次' },
  { type: 'lateralRaise5', icon: '↔️', name: '哑铃侧平举（双手各5kg）', unit: '次', hint: '约 0.2 kcal/次' },
  { type: 'lateralRaise10', icon: '↔️', name: '哑铃侧平举（双手各10kg）', unit: '次', hint: '约 0.3 kcal/次' },
  { type: 'seatedReverseFly5', icon: '🦅', name: '坐姿反向飞鸟（双手各5kg）', unit: '次', hint: '约 0.22 kcal/次' },
  { type: 'seatedReverseFly10', icon: '🦅', name: '坐姿反向飞鸟（双手各10kg）', unit: '次', hint: '约 0.33 kcal/次' },
  { type: 'gluteBridge', icon: '🌉', name: '臀桥', unit: '次', hint: '约 0.25 kcal/次' },
  { type: 'singleLegGluteBridge', icon: '🌉', name: '单腿臀桥', unit: '次', hint: '约 0.35 kcal/次，单侧完成一次记 1 次' },
  { type: 'wallSit', icon: '🧱', name: '靠墙静蹲', unit: '时长', hint: '约 5 kcal/分钟，输入坚持的分和秒' },
  { type: 'sideLegRaise', icon: '🦵', name: '侧卧抬腿', unit: '次', hint: '约 0.18 kcal/次，单侧完成一次记 1 次' },
  { type: 'seatedKneeExtension', icon: '🦵', name: '坐姿伸膝', unit: '次', hint: '约 0.16 kcal/次，单腿完成一次记 1 次' },
  { type: 'powerTwister30', icon: '🦾', name: '弹簧臂力器（估算 30kg）', unit: '次', hint: '约 0.4 kcal/次，完整压弯后恢复记 1 次' },
  { type: 'run1k', icon: '🚶', name: '1 公里跑/走', unit: '次', hint: '完成 1 公里即可，不记录用时；热量≈体重×1' },
  { type: 'runWalk1km', icon: '🏃', name: '1公里跑（8分钟内）', unit: '次', hint: '完成1公里且8分钟内记1次；热量约80大卡' },
  { type: 'runCustom', icon: '🚶', name: '自定义公里跑/走', unit: '公里', hint: '输入实际公里数，可带小数；热量≈体重×公里数' },
  { type: 'situps', icon: '🧘', name: '仰卧起坐', unit: '个', hint: '约 0.3 kcal/个' },
  { type: 'burpees', icon: '🔥', name: '波比跳', unit: '个', hint: '约 0.8 kcal/个' },
  { type: 'jumpingjacks', icon: '⭐', name: '开合跳', unit: '个', hint: '约 0.2 kcal/个' },
  { type: 'underLegClap', icon: '👏', name: '普通胯下击掌', unit: '次', hint: '约 0.18 kcal/次，每抬一条腿并在腿下击掌记 1 次' },
  { type: 'highKneeUnderLegClap', icon: '🔥', name: '高抬腿胯下击掌', unit: '次', hint: '约 0.25 kcal/次，高抬腿并在腿下击掌记 1 次' },
  { type: 'crossKneeTouch', icon: '🦵', name: '对侧提膝', unit: '次', hint: '约 0.15 kcal/次，左右各记 1 次' },
  { type: 'kneePressDown', icon: '🦵', name: '提膝下压', unit: '次', hint: '约 0.15 kcal/次，左右各记 1 次' },
]

// USMC PFT 进度条（男性 36–40 岁组，2026-12-15 底数）
const pftBaseline = { pushups: 50, pullups: 6 }
function pftScore(value: number, anchors: [number, number][]) {
  if (value <= 0) return 0
  if (value <= anchors[0][0]) return Math.round(anchors[0][1] * value / anchors[0][0])
  for (let i = 1; i < anchors.length; i++) {
    if (value <= anchors[i][0]) {
      const [x0, y0] = anchors[i - 1]; const [x1, y1] = anchors[i]
      return Math.round(y0 + (y1 - y0) * (value - x0) / (x1 - x0))
    }
  }
  return anchors[anchors.length - 1][1]
}
const pushupScore = (n: number) => pftScore(n, [[34, 40], [50, 51], [62, 60], [76, 70]])
const pullupScore = (n: number) => pftScore(n, [[5, 40], [6, 44], [8, 51], [9, 55], [13, 70], [21, 100]])
const plankScore = (seconds: number) => pftScore(seconds, [[70, 40], [122, 60], [225, 100]])
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const isDurationType = (type: ExerciseType) => type === 'plank' || type === 'farmerCarry20' || type === 'suitcaseCarry10'
const isDistanceType = (type: ExerciseType) => type === 'run1k' || type === 'run2k' || type === 'run3k' || type === 'run5k' || type === 'run10k'
// 历史兼容：2/3/5/10公里档位、死虫式、鸟狗式、仰卧哑铃飞鸟已下线，仅用于显示旧记录名称，不出现在选择列表
const legacyOptions: ExerciseOption[] = [
  { type: 'dumbbellFloorFly5', icon: '🪽', name: '仰卧哑铃飞鸟（双手各5kg）', unit: '次', hint: '约 0.25 kcal/次，躺平后双臂展开，再合到胸口正上方记 1 次' },
  { type: 'dumbbellFloorFly10', icon: '🪽', name: '仰卧哑铃飞鸟（双手各10kg）', unit: '次', hint: '约 0.4 kcal/次，躺平后双臂展开，再合到胸口正上方记 1 次' },
  { type: 'run2k', icon: '🚶', name: '2 公里跑/走', unit: '次', hint: '历史记录' },
  { type: 'run3k', icon: '🚶', name: '3 公里跑/走', unit: '次', hint: '历史记录' },
  { type: 'run5k', icon: '🚶', name: '5 公里跑/走', unit: '次', hint: '历史记录' },
  { type: 'run10k', icon: '🚶', name: '10 公里跑/走', unit: '次', hint: '历史记录' },
  { type: 'deadBug', icon: '🐞', name: '死虫式', unit: '次', hint: '约 0.18 kcal/次，左右各完成一次记 1 次' },
  { type: 'birdDog', icon: '🐕', name: '鸟狗式', unit: '次', hint: '约 0.18 kcal/次，左右各完成一次记 1 次' },
]
const optionFor = (type: ExerciseType) => options.find(item => item.type === type) ?? legacyOptions.find(item => item.type === type) ?? options[0]
const shownValue = (set: ExerciseSet) => set.value ?? set.count
const caloriesFor = (set: ExerciseSet) => set.calories ?? (set.exerciseType === 'pushups' ? shownValue(set) * 0.35 : 0)
const displaySetValue = (set: ExerciseSet) => {
  if (isDistanceType(set.exerciseType)) return '已完成'
  if (set.exerciseType === 'wallSit') { const sec = Math.round(shownValue(set)); return `${Math.floor(sec / 60)} 分 ${sec % 60} 秒` }
  if (!isDurationType(set.exerciseType)) return `${shownValue(set)} ${optionFor(set.exerciseType || 'pushups').unit}`
  const totalSeconds = Math.round(shownValue(set) * 60)
  return `${Math.floor(totalSeconds / 60)} 分 ${totalSeconds % 60} 秒`
}
const displayGroupTotal = (type: ExerciseType, sets: ExerciseSet[]) => {
  const total = sets.reduce((sum, set) => sum + shownValue(set), 0)
  if (type === 'wallSit') { const sec = Math.round(total); return `共 ${Math.floor(sec / 60)} 分 ${sec % 60} 秒` }
  if (isDurationType(type)) {
    const seconds = Math.round(total * 60)
    return `共 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
  }
  if (isDistanceType(type)) return `共完成 ${sets.length} 次`
  return `共 ${Number(total.toFixed(1))} ${optionFor(type).unit}`
}

function sortRecords(records: Exercise[]) {
  return [...records].sort((a, b) => b.date.localeCompare(a.date))
}

function mergeSavedRecord(current: Exercise[], incoming: ExerciseSaveResult, temporarySetId?: string) {
  const cleaned = current
    .map(record => ({ ...record, sets: temporarySetId ? record.sets.filter(set => set.id !== temporarySetId) : record.sets }))
    .filter(record => !record.id.startsWith('temporary-record:') || record.sets.length > 0)
  if (!incoming.incremental) return sortRecords([incoming, ...cleaned.filter(record => record.id !== incoming.id)])
  const existing = cleaned.find(record => record.id === incoming.id || record.date.slice(0, 10) === incoming.date.slice(0, 10))
  const merged: Exercise = {
    id: incoming.id,
    date: incoming.date,
    pushups: incoming.pushups,
    sets: [...incoming.sets, ...(existing?.sets ?? []).filter(set => !incoming.sets.some(newSet => newSet.id === set.id))],
  }
  return sortRecords([merged, ...cleaned.filter(record => record !== existing && record.id !== incoming.id)])
}

function removeTemporarySet(current: Exercise[], temporarySetId: string) {
  return current
    .map(record => {
      const temporary = record.sets.find(set => set.id === temporarySetId)
      return { ...record, pushups: Math.max(0, (record.pushups ?? 0) - (temporary?.count ?? 0)), sets: record.sets.filter(set => set.id !== temporarySetId) }
    })
    .filter(record => !record.id.startsWith('temporary-record:') || record.sets.length > 0)
}

export default function ExercisePage() {
  const { profiles, profileId, setProfileId, profileLoading, profileError, reloadProfiles } = useHealthProfile()
  const [records, setRecords] = useState<Exercise[]>([])
  const [date, setDate] = useState(localDate)
  const automaticDateRef = useRef(date)
  const [exerciseType, setExerciseType] = useState<ExerciseType>('pushups')
  const [value, setValue] = useState('')
  const [plankMinutes, setPlankMinutes] = useState('')
  const [plankSeconds, setPlankSeconds] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [collapsedRecords, setCollapsedRecords] = useState<Set<string>>(new Set())
  const [showOlderRecords, setShowOlderRecords] = useState(false)
  const [trendType, setTrendType] = useState<ExerciseType>('pushups')
  const [trendRange, setTrendRange] = useState<'30' | '90' | 'all'>('30')
  const [view, setView] = useState<'record' | 'plan' | 'pft'>('record')
  const [pendingDelete, setPendingDelete] = useState<ExerciseSet | null>(null)
  const [deleting, setDeleting] = useState(false)
  const selected = optionFor(exerciseType)

  const syncAutomaticDate = useCallback(() => {
    const today = localDate()
    setDate(current => current === automaticDateRef.current ? today : current)
    automaticDateRef.current = today
  }, [])

  // 页面跨过零点、电脑休眠后恢复或重新切回标签页时，自动日期应跟随本地当天。
  // 如果用户手动选择了历史日期，则保留其选择，不强行覆盖。
  useEffect(() => {
    const refreshDate = () => {
      if (document.visibilityState === 'visible') syncAutomaticDate()
    }
    const timer = window.setInterval(refreshDate, 60_000)
    window.addEventListener('focus', refreshDate)
    window.addEventListener('pageshow', refreshDate)
    document.addEventListener('visibilitychange', refreshDate)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshDate)
      window.removeEventListener('pageshow', refreshDate)
      document.removeEventListener('visibilitychange', refreshDate)
    }
  }, [syncAutomaticDate])

  useEffect(() => { if (!profileId) return; setLoading(true); fetch(`/api/exercise?profileId=${profileId}`, { cache: 'no-store' }).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setRecords(Array.isArray(data) ? data.filter((record: Exercise) => record.sets?.length) : data) }).catch(error => toast.error(error.message)).finally(() => setLoading(false)) }, [profileId])
  const allSets = useMemo(() => records.flatMap(record => record.sets), [records])
  const totalCalories = useMemo(() => allSets.reduce((sum, set) => sum + caloriesFor(set), 0), [allSets])
  const trendData = useMemo(() => {
    const totals = new Map(records.map(record => {
      const sets = record.sets.filter(set => (set.exerciseType || 'pushups') === trendType)
      return [record.date.slice(0, 10), Number(sets.reduce((sum, set) => sum + shownValue(set), 0).toFixed(2))] as const
    }))
    if (trendRange === 'all') return Array.from(totals.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([fullDate, value]) => ({ fullDate, date: fullDate.slice(5).replace('-', '/'), value }))
    const days = Number(trendRange)
    const today = new Date(`${localDate()}T00:00:00`)
    return Array.from({ length: days }, (_, index) => {
      const current = new Date(today)
      current.setDate(today.getDate() - days + index + 1)
      const fullDate = new Date(current.getTime() - current.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
      return { fullDate, date: fullDate.slice(5).replace('-', '/'), value: totals.get(fullDate) ?? 0 }
    })
  }, [records, trendType, trendRange])
  const hasTrendData = trendData.some(point => point.value > 0)
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const recentRecords = records.filter(record => new Date(record.date).getTime() >= oneWeekAgo)
  const olderRecords = records.filter(record => new Date(record.date).getTime() < oneWeekAgo)

  async function save(event: FormEvent) {
    event.preventDefault()
    const today = localDate()
    const submittedDate = date === automaticDateRef.current ? today : date
    if (submittedDate !== date) setDate(submittedDate)
    automaticDateRef.current = today
    const submittedValue = isDistanceType(exerciseType)
      ? 1
      : exerciseType === 'runCustom'
      ? Number(value)
      : exerciseType === 'wallSit'
      ? Number(plankMinutes || 0) * 60 + Number(plankSeconds || 0)
      : isDurationType(exerciseType)
      ? (Number(plankMinutes || 0) * 60 + Number(plankSeconds || 0)) / 60
      : Number(value)
    if (!Number.isFinite(submittedValue) || submittedValue <= 0 || ((isDurationType(exerciseType) || exerciseType === 'wallSit') && Number(plankSeconds || 0) > 59)) {
      toast.error('请输入有效的训练数据')
      return
    }
    const temporarySetId = `temporary-set:${Date.now()}`
    const optimisticSet: ExerciseSet = { id: temporarySetId, count: exerciseType === 'pushups' ? Math.trunc(submittedValue) : 0, exerciseType, value: submittedValue, calories: null, recordedAt: new Date().toISOString() }
    setRecords(current => {
      const existing = current.find(record => record.date.slice(0, 10) === submittedDate)
      const optimisticRecord: Exercise = existing
        ? { ...existing, pushups: (existing.pushups ?? 0) + optimisticSet.count, sets: [optimisticSet, ...existing.sets] }
        : { id: `temporary-record:${submittedDate}`, date: `${submittedDate}T00:00:00.000Z`, pushups: optimisticSet.count, sets: [optimisticSet] }
      return sortRecords([optimisticRecord, ...current.filter(record => record !== existing)])
    })
    setBusy(true)
    setValue(''); setPlankMinutes(''); setPlankSeconds('')
    try {
      const data = await reliableJsonPost<ExerciseSaveResult>('/api/exercise', { profileId, date: submittedDate, exerciseType, value: submittedValue, clientRequestId: newClientRequestId() })
      setRecords(current => mergeSavedRecord(current, data, temporarySetId))
      toast.success(`已记录${selected.name}`)
    } catch (error) {
      setRecords(current => removeTemporarySet(current, temporarySetId))
      if (exerciseType === 'wallSit') { setPlankMinutes(String(Math.floor(submittedValue / 60))); setPlankSeconds(String(Math.round(submittedValue % 60))) } else if (isDurationType(exerciseType)) { setPlankMinutes(String(Math.floor(submittedValue))); setPlankSeconds(String(Math.round((submittedValue % 1) * 60))) } else setValue(String(submittedValue))
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally { setBusy(false) }
  }
  function toggleGroup(key: string) { setExpandedGroups(current => { const next = new Set(current); next.has(key) ? next.delete(key) : next.add(key); return next }) }
  function toggleRecord(id: string) { setCollapsedRecords(current => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next }) }
  async function removeSet(set: ExerciseSet) {
    setDeleting(true)
    try {
      const response = await fetch(`/api/exercise/sets/${set.id}`, { method: 'DELETE' }); const data = await response.json()
      if (!response.ok) return toast.error(data.error || '删除失败')
      setRecords(current => current.map(record => record.id === data.id ? data : record).filter(record => record.sets?.length)); toast.success('这次记录已删除')
      setPendingDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  function renderRecord(record: Exercise) {
    const groups = [...options, ...legacyOptions].map(option => ({ option, sets: record.sets.filter(set => (set.exerciseType || 'pushups') === option.type) })).filter(group => group.sets.length)
    const dailyCalories = record.sets.reduce((sum, set) => sum + caloriesFor(set), 0)
    const isCollapsed = collapsedRecords.has(record.id)
    return <div key={record.id} className="border-b last:border-0">
      <button type="button" onClick={() => toggleRecord(record.id)} className="flex w-full items-center justify-between gap-3 bg-gray-50/70 px-4 py-3 text-left">
        <b>{record.date.slice(0, 10)}</b>
        <span className="flex items-center gap-2 text-sm font-medium text-orange-600">当天约 {dailyCalories.toFixed(1)} kcal{isCollapsed ? <ChevronDown className="h-5 w-5 text-gray-400"/> : <ChevronUp className="h-5 w-5 text-gray-400"/>}</span>
      </button>
      {!isCollapsed && <div className="divide-y divide-gray-100">{groups.map(({ option, sets }) => {
        const key = `${record.id}:${option.type}`
        const isOpen = expandedGroups.has(key)
        const calories = sets.reduce((sum, set) => sum + caloriesFor(set), 0)
        return <div key={key}>
          <button type="button" onClick={() => toggleGroup(key)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span className="text-xl">{option.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-gray-900">{option.name}</div>
              <div className="mt-0.5 text-sm text-gray-600">{displayGroupTotal(option.type, sets)} · 约 {calories.toFixed(1)} kcal</div>
            </div>
            {isOpen ? <ChevronUp className="h-5 w-5 shrink-0 text-gray-400"/> : <ChevronDown className="h-5 w-5 shrink-0 text-gray-400"/>}
          </button>
          {isOpen && <div className="space-y-2 border-t bg-gray-50 px-4 py-3">{sets.map(set => <div key={set.id} className="flex items-center rounded-lg border bg-white px-3 py-2">
            <div className="min-w-0 flex-1"><b>{displaySetValue(set)}</b><div className="text-xs text-gray-500">{new Date(set.recordedAt).toLocaleString('zh-CN')} · 约 {caloriesFor(set).toFixed(1)} kcal</div></div>
            <button type="button" onClick={() => setPendingDelete(set)} className="p-2 text-red-500" aria-label={`删除这次${option.name}记录`}><Trash2 className="h-4 w-4"/></button>
          </div>)}</div>}
        </div>
      })}</div>}
    </div>
  }

  return <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-5">
    <HealthProfileGate profiles={profiles} profileId={profileId} loading={profileLoading} error={profileError} onSelect={setProfileId} onRetry={reloadProfiles}/>
    <header>
      <div className="flex items-center justify-between gap-3"><Link href="/health" className="text-lg font-medium text-gray-700 inline-flex items-center gap-2"><ArrowLeft className="w-6 h-6"/>健康记录</Link>{profileId && <ProfileSelect profiles={profiles} value={profileId} onChange={setProfileId}/>}</div>
      <div className="mt-3 flex items-center gap-3"><div className="rounded-xl bg-slate-900 p-2.5 text-white"><Dumbbell className="h-6 w-6"/></div><div><h1 className="text-2xl font-black tracking-tight">USMC TRAINING</h1><p className="text-sm text-gray-500">海军陆战队简化训练·每次完成就记</p></div></div>
    </header>

    <nav className="grid grid-cols-3 rounded-xl bg-slate-100 p-1" aria-label="训练页面切换">
      <button type="button" onClick={() => setView('record')} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${view === 'record' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>自由记录</button>
      <button type="button" onClick={() => setView('plan')} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${view === 'plan' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'}`}>周训练计划</button>
      <button type="button" onClick={() => setView('pft')} className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${view === 'pft' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500'}`}>PFT 进度</button>
    </nav>


    {view === 'pft' && (() => {
      const bestOf = (type: ExerciseType) => allSets.filter(set => (set.exerciseType || 'pushups') === type).reduce((best, set) => Math.max(best, shownValue(set)), 0)
      const pushups = Math.max(bestOf('pushups'), pftBaseline.pushups)
      const pullupsUnderhand = Math.max(bestOf('pullups'), pftBaseline.pullups)
      const pullupsOverhand = bestOf('pullupsOverhand')
      const pullups = Math.max(pullupsUnderhand, pullupsOverhand)
      const plankMinutesBest = bestOf('plank')
      const plankSeconds = Math.round(plankMinutesBest * 60)
      const upper = Math.max(pushupScore(pushups), pullupScore(pullups))
      const total = upper + (plankSeconds > 0 ? plankScore(plankSeconds) : 0)
      const rows = [
        { name: '俯卧撑（2分钟）', current: `${pushups} 个`, score: pushupScore(pushups), max: 70, next: '下一档 62 个 = 60 分 · 76 个封顶 70 分' },
        { name: '引体向上（正反手取高）', current: `${pullups} 个（反手 ${pullupsUnderhand} · 正手 ${pullupsOverhand}）`, score: pullupScore(pullups), max: 100, next: '下一档 9 个 = 55 分 · 13 个 = 70 分 · 21 个 = 100 分' },
        { name: '平板支撑', current: plankSeconds > 0 ? `${Math.floor(plankSeconds / 60)} 分 ${plankSeconds % 60} 秒` : '待测', score: plankSeconds > 0 ? plankScore(plankSeconds) : 0, max: 100, next: '先测底数 · 1分10秒 = 40 分 · 2分02秒 = 60 分 · 3分45秒 = 100 分' },
      ]
      return <section className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">USMC PFT 进度条</h2><span className="text-sm font-bold text-emerald-700">已测 {total} 分</span></div>
        <p className="mt-0.5 text-xs text-gray-400">男性 36–40 岁组 · 俯卧撑与引体取高分计入 · 满分 200（跑步项已去掉）</p>
        <div className="mt-4 space-y-4">{rows.map(row => <div key={row.name}>
          <div className="flex items-center justify-between text-sm"><span className="font-medium">{row.name}</span><span className="text-gray-600">{row.current} · <b className="text-slate-900">{row.score} 分</b></span></div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, row.score / row.max * 100)}%` }} /></div>
          <div className="mt-1 text-xs text-gray-400">{row.next}</div>
        </div>)}</div>
      </section>
    })()}

    {view === 'pft' ? null : view === 'plan' && profileId ? <WeeklyTrainingPlan profileId={profileId} records={records} onRecordChange={data => setRecords(current => mergeSavedRecord(current, data as ExerciseSaveResult))}/> : <>
    <form onSubmit={save} className="bg-white border rounded-2xl p-4 shadow-sm space-y-4">
      <label className="relative flex w-full overflow-hidden border rounded-lg bg-white px-3 py-2 text-base text-gray-700"><span>{date.replaceAll('-', '/')}</span><input aria-label="记录日期" type="date" max={localDate()} value={date} onChange={event => setDate(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/></label>
      <label className="block text-sm font-medium">训练项目<select value={exerciseType} onChange={event => { setExerciseType(event.target.value as ExerciseType); setValue(''); setPlankMinutes(''); setPlankSeconds('') }} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-base">{options.map(item => <option key={item.type} value={item.type}>{item.icon} {item.name}</option>)}</select></label>
      {isDistanceType(exerciseType) ? <div className="rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-800">{selected.hint}</div> : (isDurationType(exerciseType) || exerciseType === 'wallSit') ? <div className="text-sm font-medium"><div>{selected.name}·时长</div><div className="mt-1 grid grid-cols-2 gap-3"><label className="flex items-center gap-2"><input aria-label="分钟" type="number" min="0" step="1" inputMode="numeric" value={plankMinutes} onChange={event => setPlankMinutes(event.target.value)} className="min-w-0 w-full border rounded-lg px-3 py-2.5 text-base" placeholder="0"/><span className="shrink-0">分</span></label><label className="flex items-center gap-2"><input aria-label="秒" type="number" min="0" max="59" step="1" inputMode="numeric" value={plankSeconds} onChange={event => setPlankSeconds(event.target.value)} className="min-w-0 w-full border rounded-lg px-3 py-2.5 text-base" placeholder="30"/><span className="shrink-0">秒</span></label></div><span className="mt-1.5 block text-xs font-normal text-gray-500">{selected.hint}，支持记录 0 分 30 秒</span></div> : <label className="text-sm font-medium block">{selected.name}·{selected.unit}<input type="number" min="0.1" step="0.1" inputMode="decimal" value={value} onChange={event => setValue(event.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2.5 text-base" placeholder="例如 20"/><span className="mt-1.5 block text-xs font-normal text-gray-500">{selected.hint}，实际消耗会受强度、体重和动作质量影响</span></label>}
      <button disabled={busy || (!isDistanceType(exerciseType) && ((isDurationType(exerciseType) || exerciseType === 'wallSit') ? Number(plankMinutes || 0) * 60 + Number(plankSeconds || 0) <= 0 : !value)) || !profileId} className="w-full bg-emerald-600 text-white rounded-lg py-3 font-medium disabled:opacity-50 flex justify-center items-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4"/>}记录这次训练</button>
    </form>

    <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><h2 className="border-b px-4 py-3 font-semibold">每日训练汇总</h2>{loading ? <div className="p-6 text-center text-gray-400">读取中…</div> : !records.length ? <div className="p-6 text-center text-gray-400">还没有训练记录</div> : <>{recentRecords.map(renderRecord)}{olderRecords.length > 0 && <button type="button" onClick={() => setShowOlderRecords(value => !value)} className="flex w-full items-center justify-center gap-2 border-t bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">{showOlderRecords ? <ChevronUp className="h-4 w-4"/> : <ChevronDown className="h-4 w-4"/>}{showOlderRecords ? '收起一周前记录' : `展开一周前记录（${olderRecords.length} 天）`}</button>}{showOlderRecords && olderRecords.map(renderRecord)}</>}</section>

    <section className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 p-4 text-white shadow-sm"><div className="flex items-center gap-2 text-sm text-orange-50"><Flame className="h-4 w-4"/>累计估算消耗</div><div className="mt-2 text-2xl font-black">{totalCalories.toFixed(0)} kcal</div></div><div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="text-sm text-gray-500">训练次数</div><div className="mt-2 text-2xl font-black">{allSets.length} 次</div></div></section>

    <section className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">运动趋势</h2><p className="mt-0.5 text-xs text-gray-400">拖动下方滑块可缩放和平移</p></div><div className="flex gap-2"><select aria-label="选择趋势范围" value={trendRange} onChange={event => setTrendRange(event.target.value as '30' | '90' | 'all')} className="rounded-lg border bg-white px-2 py-2 text-sm"><option value="30">过去30天</option><option value="90">过去90天</option><option value="all">全部</option></select><select aria-label="选择趋势项目" value={trendType} onChange={event => setTrendType(event.target.value as ExerciseType)} className="max-w-[130px] rounded-lg border bg-white px-2 py-2 text-sm">{options.map(item => <option key={item.type} value={item.type}>{item.name}</option>)}</select></div></div>
      {hasTrendData ? <div className="mt-4 h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb"/><XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" minTickGap={24}/><YAxis allowDecimals={trendType === 'plank'} tick={{ fontSize: 12 }} stroke="#9ca3af"/><Tooltip formatter={(number) => [`${number ?? 0} ${optionFor(trendType).unit}`, optionFor(trendType).name]}/><Line type="monotone" dataKey="value" name={optionFor(trendType).name} stroke="#059669" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }}/><Brush dataKey="date" height={28} stroke="#059669" travellerWidth={12}/></LineChart></ResponsiveContainer></div> : <div className="flex h-48 items-center justify-center text-sm text-gray-400">这段时间还没有{optionFor(trendType).name}记录</div>}
    </section>
    <p className="pb-2 text-center text-xs text-gray-400">热量为健身记录用估算值；有体重记录时跑步和平板支撑按最新体重计算，否则按 70kg 估算。</p>
    </>}
    {pendingDelete && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !deleting) setPendingDelete(null) }}>
      <div role="dialog" aria-modal="true" aria-labelledby="delete-exercise-title" aria-describedby="delete-exercise-description" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-600"><Trash2 className="h-5 w-5"/></div>
        <h2 id="delete-exercise-title" className="mt-4 text-lg font-bold text-slate-900">删除这次训练记录？</h2>
        <p id="delete-exercise-description" className="mt-2 text-sm leading-6 text-slate-600">即将删除“{optionFor(pendingDelete.exerciseType || 'pushups').name}”的这次记录（{displaySetValue(pendingDelete)}）。删除后会重新计算当天汇总和周计划进度。</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" disabled={deleting} onClick={() => setPendingDelete(null)} className="rounded-xl border px-4 py-2.5 font-semibold text-slate-700 disabled:opacity-50">取消</button>
          <button type="button" disabled={deleting} onClick={() => removeSet(pendingDelete)} className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white disabled:opacity-60">{deleting ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4"/>}{deleting ? '删除中…' : '确认删除'}</button>
        </div>
      </div>
    </div>}
  </div>
}
