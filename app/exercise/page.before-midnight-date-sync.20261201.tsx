'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronDown, ChevronUp, Dumbbell, Flame, Loader2, Save, Trash2 } from 'lucide-react'
import { Brush, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import toast from 'react-hot-toast'
import ProfileSelect from '@/components/health/ProfileSelect'
import HealthProfileGate from '@/components/health/HealthProfileGate'
import { useHealthProfile } from '@/hooks/useHealthProfile'

type ExerciseType = 'pushups' | 'squats' | 'underLegClap' | 'abwheel' | 'halfAbwheel' | 'dumbbellCurl5' | 'dumbbellCurl10' | 'dumbbellReverseFly5' | 'dumbbellReverseFly10' | 'powerTwister30' | 'plank' | 'run3k' | 'run5k' | 'run10k' | 'situps' | 'pullups' | 'burpees' | 'jumpingjacks'
type ExerciseSet = { id: string; count: number; exerciseType: ExerciseType; value: number | null; calories: number | null; recordedAt: string }
type Exercise = { id: string; date: string; pushups: number | null; sets: ExerciseSet[] }
type ExerciseOption = { type: ExerciseType; icon: string; name: string; unit: string; hint: string }

const options: ExerciseOption[] = [
  { type: 'pushups', icon: '💪', name: '俯卧撑', unit: '个', hint: '约 0.35 kcal/个' },
  { type: 'squats', icon: '🦵', name: '深蹲', unit: '个', hint: '约 0.32 kcal/个' },
  { type: 'underLegClap', icon: '👏', name: '交替抬腿胯下击掌', unit: '次', hint: '约 0.18 kcal/次，每抬一条腿并在腿下击掌记 1 次' },
  { type: 'abwheel', icon: '🔘', name: '健腹轮', unit: '个', hint: '约 0.5 kcal/个' },
  { type: 'halfAbwheel', icon: '◐', name: '半程健腹轮', unit: '个', hint: '约 0.3 kcal/个' },
  { type: 'dumbbellCurl5', icon: '🏋️', name: '5 公斤哑铃弯举', unit: '次', hint: '约 0.12 kcal/次，单手完整弯举 1 次就记 1 次' },
  { type: 'dumbbellCurl10', icon: '🏋️', name: '10 公斤哑铃弯举', unit: '次', hint: '约 0.18 kcal/次，单手完整弯举 1 次就记 1 次' },
  { type: 'dumbbellReverseFly5', icon: '🦅', name: '站姿哑铃反向飞鸟（双手各5kg）', unit: '次', hint: '约 0.25 kcal/次，双手打开后回到胸前记 1 次' },
  { type: 'dumbbellReverseFly10', icon: '🦅', name: '站姿哑铃反向飞鸟（双手各10kg）', unit: '次', hint: '约 0.4 kcal/次，双手打开后回到胸前记 1 次' },
  { type: 'powerTwister30', icon: '🦾', name: '弹簧臂力器（估算 30kg）', unit: '次', hint: '约 0.4 kcal/次，完整压弯后恢复记 1 次' },
  { type: 'plank', icon: '⏱️', name: '平板支撑', unit: '时长', hint: '约 4 kcal/分钟（70kg）' },
  { type: 'run3k', icon: '🏃', name: '3 公里跑', unit: '用时（分钟）', hint: '热量≈体重×3' },
  { type: 'run5k', icon: '🏃', name: '5 公里跑', unit: '用时（分钟）', hint: '热量≈体重×5' },
  { type: 'run10k', icon: '🏃', name: '10 公里跑', unit: '用时（分钟）', hint: '热量≈体重×10' },
  { type: 'situps', icon: '🧘', name: '仰卧起坐', unit: '个', hint: '约 0.3 kcal/个' },
  { type: 'pullups', icon: '🏋️', name: '引体向上', unit: '个', hint: '约 1 kcal/个' },
  { type: 'burpees', icon: '🔥', name: '波比跳', unit: '个', hint: '约 0.8 kcal/个' },
  { type: 'jumpingjacks', icon: '⭐', name: '开合跳', unit: '个', hint: '约 0.2 kcal/个' },
]
const localDate = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const optionFor = (type: ExerciseType) => options.find(item => item.type === type) ?? options[0]
const shownValue = (set: ExerciseSet) => set.value ?? set.count
const caloriesFor = (set: ExerciseSet) => set.calories ?? (set.exerciseType === 'pushups' ? shownValue(set) * 0.35 : 0)
const displaySetValue = (set: ExerciseSet) => {
  if (set.exerciseType !== 'plank') return `${shownValue(set)} ${optionFor(set.exerciseType || 'pushups').unit}`
  const totalSeconds = Math.round(shownValue(set) * 60)
  return `${Math.floor(totalSeconds / 60)} 分 ${totalSeconds % 60} 秒`
}
const displayGroupTotal = (type: ExerciseType, sets: ExerciseSet[]) => {
  const total = sets.reduce((sum, set) => sum + shownValue(set), 0)
  if (type === 'plank') {
    const seconds = Math.round(total * 60)
    return `共 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`
  }
  if (type === 'run3k' || type === 'run5k' || type === 'run10k') return `共 ${sets.length} 次 · 总用时 ${Number(total.toFixed(1))} 分钟`
  return `共 ${Number(total.toFixed(1))} ${optionFor(type).unit}`
}

export default function ExercisePage() {
  const { profiles, profileId, setProfileId, profileLoading, profileError, reloadProfiles } = useHealthProfile()
  const [records, setRecords] = useState<Exercise[]>([])
  const [date, setDate] = useState(localDate)
  const [exerciseType, setExerciseType] = useState<ExerciseType>('pushups')
  const [value, setValue] = useState('')
  const [plankMinutes, setPlankMinutes] = useState('')
  const [plankSeconds, setPlankSeconds] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [showOlderRecords, setShowOlderRecords] = useState(false)
  const [trendType, setTrendType] = useState<ExerciseType>('pushups')
  const [trendRange, setTrendRange] = useState<'30' | '90' | 'all'>('30')
  const selected = optionFor(exerciseType)

  useEffect(() => { if (!profileId) return; setLoading(true); fetch(`/api/exercise?profileId=${profileId}`, { cache: 'no-store' }).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setRecords(data) }).catch(error => toast.error(error.message)).finally(() => setLoading(false)) }, [profileId])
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
    const submittedValue = exerciseType === 'plank'
      ? (Number(plankMinutes || 0) * 60 + Number(plankSeconds || 0)) / 60
      : Number(value)
    if (!Number.isFinite(submittedValue) || submittedValue <= 0 || (exerciseType === 'plank' && Number(plankSeconds || 0) > 59)) {
      toast.error('请输入有效的训练数据')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/exercise', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profileId, date, exerciseType, value: submittedValue }) })
      const data = await response.json(); if (!response.ok) throw new Error(data.error)
      setRecords(current => [data, ...current.filter(record => record.id !== data.id)].sort((a, b) => b.date.localeCompare(a.date)))
      setValue(''); setPlankMinutes(''); setPlankSeconds(''); toast.success(`已记录${selected.name}`)
    } catch (error) { toast.error(error instanceof Error ? error.message : '保存失败') } finally { setBusy(false) }
  }
  function toggleGroup(key: string) { setExpandedGroups(current => { const next = new Set(current); next.has(key) ? next.delete(key) : next.add(key); return next }) }
  async function removeSet(set: ExerciseSet) {
    const item = optionFor(set.exerciseType || 'pushups')
    if (!confirm(`确定删除这次${item.name}记录吗？`)) return
    const response = await fetch(`/api/exercise/sets/${set.id}`, { method: 'DELETE' }); const data = await response.json()
    if (!response.ok) return toast.error(data.error || '删除失败')
    setRecords(current => current.map(record => record.id === data.id ? data : record)); toast.success('这次记录已删除')
  }

  function renderRecord(record: Exercise) {
    const groups = options.map(option => ({ option, sets: record.sets.filter(set => (set.exerciseType || 'pushups') === option.type) })).filter(group => group.sets.length)
    const dailyCalories = record.sets.reduce((sum, set) => sum + caloriesFor(set), 0)
    return <div key={record.id} className="border-b last:border-0">
      <div className="flex items-center justify-between bg-gray-50/70 px-4 py-3">
        <b>{record.date.slice(0, 10)}</b>
        <span className="text-sm font-medium text-orange-600">当天约 {dailyCalories.toFixed(1)} kcal</span>
      </div>
      <div className="divide-y divide-gray-100">{groups.map(({ option, sets }) => {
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
            <button type="button" onClick={() => removeSet(set)} className="p-2 text-red-500" aria-label="删除这次"><Trash2 className="h-4 w-4"/></button>
          </div>)}</div>}
        </div>
      })}</div>
    </div>
  }

  return <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-5">
    <HealthProfileGate profiles={profiles} profileId={profileId} loading={profileLoading} error={profileError} onSelect={setProfileId} onRetry={reloadProfiles}/>
    <header>
      <div className="flex items-center justify-between gap-3"><Link href="/health" className="text-lg font-medium text-gray-700 inline-flex items-center gap-2"><ArrowLeft className="w-6 h-6"/>健康记录</Link>{profileId && <ProfileSelect profiles={profiles} value={profileId} onChange={setProfileId}/>}</div>
      <div className="mt-3 flex items-center gap-3"><div className="rounded-xl bg-slate-900 p-2.5 text-white"><Dumbbell className="h-6 w-6"/></div><div><h1 className="text-2xl font-black tracking-tight">USMC TRAINING</h1><p className="text-sm text-gray-500">海军陆战队简化训练·每次完成就记</p></div></div>
    </header>

    <form onSubmit={save} className="bg-white border rounded-2xl p-4 shadow-sm space-y-4">
      <label className="relative flex w-full overflow-hidden border rounded-lg bg-white px-3 py-2 text-base text-gray-700"><span>{date.replaceAll('-', '/')}</span><input aria-label="记录日期" type="date" value={date} onChange={event => setDate(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/></label>
      <label className="block text-sm font-medium">训练项目<select value={exerciseType} onChange={event => { setExerciseType(event.target.value as ExerciseType); setValue(''); setPlankMinutes(''); setPlankSeconds('') }} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-base">{options.map(item => <option key={item.type} value={item.type}>{item.icon} {item.name}</option>)}</select></label>
      {exerciseType === 'plank' ? <div className="text-sm font-medium"><div>平板支撑·时长</div><div className="mt-1 grid grid-cols-2 gap-3"><label className="flex items-center gap-2"><input aria-label="分钟" type="number" min="0" step="1" inputMode="numeric" value={plankMinutes} onChange={event => setPlankMinutes(event.target.value)} className="min-w-0 w-full border rounded-lg px-3 py-2.5 text-base" placeholder="0"/><span className="shrink-0">分</span></label><label className="flex items-center gap-2"><input aria-label="秒" type="number" min="0" max="59" step="1" inputMode="numeric" value={plankSeconds} onChange={event => setPlankSeconds(event.target.value)} className="min-w-0 w-full border rounded-lg px-3 py-2.5 text-base" placeholder="30"/><span className="shrink-0">秒</span></label></div><span className="mt-1.5 block text-xs font-normal text-gray-500">{selected.hint}，支持记录 0 分 30 秒</span></div> : <label className="text-sm font-medium block">{selected.name}·{selected.unit}<input type="number" min={['run3k', 'run5k', 'run10k'].includes(exerciseType) ? '0.1' : '1'} step={['run3k', 'run5k', 'run10k'].includes(exerciseType) ? '0.1' : '1'} inputMode={['run3k', 'run5k', 'run10k'].includes(exerciseType) ? 'decimal' : 'numeric'} value={value} onChange={event => setValue(event.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2.5 text-base" placeholder={exerciseType.startsWith('run') ? '例如 28.5' : '例如 20'}/><span className="mt-1.5 block text-xs font-normal text-gray-500">{selected.hint}，实际消耗会受强度、体重和动作质量影响</span></label>}
      <button disabled={busy || (exerciseType === 'plank' ? Number(plankMinutes || 0) * 60 + Number(plankSeconds || 0) <= 0 : !value) || !profileId} className="w-full bg-emerald-600 text-white rounded-lg py-3 font-medium disabled:opacity-50 flex justify-center items-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <Save className="w-4 h-4"/>}记录这次训练</button>
    </form>

    <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><h2 className="border-b px-4 py-3 font-semibold">每日训练汇总</h2>{loading ? <div className="p-6 text-center text-gray-400">读取中…</div> : !records.length ? <div className="p-6 text-center text-gray-400">还没有训练记录</div> : <>{recentRecords.map(renderRecord)}{olderRecords.length > 0 && <button type="button" onClick={() => setShowOlderRecords(value => !value)} className="flex w-full items-center justify-center gap-2 border-t bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100">{showOlderRecords ? <ChevronUp className="h-4 w-4"/> : <ChevronDown className="h-4 w-4"/>}{showOlderRecords ? '收起一周前记录' : `展开一周前记录（${olderRecords.length} 天）`}</button>}{showOlderRecords && olderRecords.map(renderRecord)}</>}</section>

    <section className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-gradient-to-br from-orange-500 to-red-500 p-4 text-white shadow-sm"><div className="flex items-center gap-2 text-sm text-orange-50"><Flame className="h-4 w-4"/>累计估算消耗</div><div className="mt-2 text-2xl font-black">{totalCalories.toFixed(0)} kcal</div></div><div className="rounded-2xl border bg-white p-4 shadow-sm"><div className="text-sm text-gray-500">训练次数</div><div className="mt-2 text-2xl font-black">{allSets.length} 次</div></div></section>

    <section className="rounded-2xl border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">运动趋势</h2><p className="mt-0.5 text-xs text-gray-400">拖动下方滑块可缩放和平移</p></div><div className="flex gap-2"><select aria-label="选择趋势范围" value={trendRange} onChange={event => setTrendRange(event.target.value as '30' | '90' | 'all')} className="rounded-lg border bg-white px-2 py-2 text-sm"><option value="30">过去30天</option><option value="90">过去90天</option><option value="all">全部</option></select><select aria-label="选择趋势项目" value={trendType} onChange={event => setTrendType(event.target.value as ExerciseType)} className="max-w-[130px] rounded-lg border bg-white px-2 py-2 text-sm">{options.map(item => <option key={item.type} value={item.type}>{item.name}</option>)}</select></div></div>
      {hasTrendData ? <div className="mt-4 h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb"/><XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" minTickGap={24}/><YAxis allowDecimals={trendType === 'plank' || trendType === 'run3k' || trendType === 'run5k' || trendType === 'run10k'} tick={{ fontSize: 12 }} stroke="#9ca3af"/><Tooltip formatter={(number) => [`${number ?? 0} ${optionFor(trendType).unit}`, optionFor(trendType).name]}/><Line type="monotone" dataKey="value" name={optionFor(trendType).name} stroke="#059669" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }}/><Brush dataKey="date" height={28} stroke="#059669" travellerWidth={12}/></LineChart></ResponsiveContainer></div> : <div className="flex h-48 items-center justify-center text-sm text-gray-400">这段时间还没有{optionFor(trendType).name}记录</div>}
    </section>
    <p className="pb-2 text-center text-xs text-gray-400">热量为健身记录用估算值；有体重记录时跑步和平板支撑按最新体重计算，否则按 70kg 估算。</p>
  </div>
}
