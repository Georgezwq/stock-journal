'use client'

import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  HeartPulse,
  Scale,
  Trash2,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import toast from 'react-hot-toast'
import Link from 'next/link'
import ProfileSelect from '@/components/health/ProfileSelect'
import HealthProfileGate from '@/components/health/HealthProfileGate'
import { useHealthProfile } from '@/hooks/useHealthProfile'

type HealthRecord = {
  id: string
  measuredAt: string
  weight?: number | null
  systolic?: number | null
  diastolic?: number | null
  pulse?: number | null
  notes?: string | null
}

function localDateTime() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 16)
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

function parseMeasurements(notes?: string | null) {
  if (!notes) return {}
  const pick = (label: string) => {
    const match = notes.match(new RegExp(`${label}\\s*([0-9]+(?:\\.[0-9]+)?)\\s*cm`))
    return match ? Number(match[1]) : undefined
  }
  return { chest: pick('胸围'), waist: pick('腰围'), hip: pick('臀围') }
}

function optionalNumber(value: string) {
  if (!value.trim()) return undefined
  const number = Number(value)
  return Number.isFinite(number) ? number : undefined
}

export default function HealthPage() {
  const { profiles, profileId, setProfileId, profileLoading, profileError, reloadProfiles } = useHealthProfile()
  const [recordType, setRecordType] = useState<'weight' | 'bloodPressure' | 'measurements'>('weight')
  const [records, setRecords] = useState<HealthRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [measuredAt, setMeasuredAt] = useState(localDateTime)
  const [weight, setWeight] = useState('')
  const [systolic, setSystolic] = useState('')
  const [diastolic, setDiastolic] = useState('')
  const [pulse, setPulse] = useState('')
  const [chest, setChest] = useState('')
  const [waist, setWaist] = useState('')
  const [hip, setHip] = useState('')
  const [notes, setNotes] = useState('')
  const [showOlderRecords, setShowOlderRecords] = useState(false)
  const [trendRange, setTrendRange] = useState<'30' | '90' | 'all'>('all')

  useEffect(() => {
    if (profileId) void loadRecords()
  }, [profileId])

  async function loadRecords() {
    try {
      setLoading(true)
      const response = await fetch(`/api/health?profileId=${profileId}`, { cache: 'no-store' })
      if (!response.ok) throw new Error('读取失败')
      setRecords(await response.json())
    } catch {
      toast.error('云端健康记录读取失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime()),
    [records]
  )
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const recentRecords = sortedRecords.filter((record) => new Date(record.measuredAt).getTime() >= oneWeekAgo)
  const olderRecords = sortedRecords.filter((record) => new Date(record.measuredAt).getTime() < oneWeekAgo)

  const chartData = useMemo(() => {
    const rangeStart = trendRange === 'all'
      ? null
      : new Date(new Date().setHours(0, 0, 0, 0) - (Number(trendRange) - 1) * 24 * 60 * 60 * 1000).getTime()

    return [...records]
      .filter((record) => rangeStart === null || new Date(record.measuredAt).getTime() >= rangeStart)
      .sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime())
      .map((record) => ({
        ...record,
        ...parseMeasurements(record.notes),
        label: formatDateTime(record.measuredAt),
      }))
  }, [records, trendRange])

  const trendRangeLabel = trendRange === 'all' ? '全部记录' : `最近${trendRange}天`

  const latestWeight = sortedRecords.find((record) => record.weight != null)
  const latestBloodPressure = sortedRecords.find(
    (record) => record.systolic != null && record.diastolic != null
  )
  const latestPulse = sortedRecords.find((record) => record.pulse != null)
  const latestMeasurements = sortedRecords
    .map((record) => ({ record, ...parseMeasurements(record.notes) }))
    .find((item) => item.chest != null || item.waist != null || item.hip != null)

  const weightChange = useMemo(() => {
    const weightRecords = sortedRecords.filter((record) => record.weight != null)
    if (weightRecords.length < 2) return null
    return (weightRecords[0].weight ?? 0) - (weightRecords[1].weight ?? 0)
  }, [sortedRecords])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextWeight = optionalNumber(weight)
    const nextSystolic = optionalNumber(systolic)
    const nextDiastolic = optionalNumber(diastolic)
    const nextPulse = optionalNumber(pulse)

    if (recordType === 'weight' && nextWeight === undefined) {
      toast.error('请填写体重')
      return
    }
    if (recordType === 'bloodPressure' && (nextSystolic === undefined || nextDiastolic === undefined)) {
      toast.error('血压需要同时填写收缩压和舒张压')
      return
    }
    const nextChest = optionalNumber(chest)
    const nextWaist = optionalNumber(waist)
    const nextHip = optionalNumber(hip)
    if (recordType === 'measurements' && nextChest === undefined && nextWaist === undefined && nextHip === undefined) {
      toast.error('请至少填写一项围度')
      return
    }
    const measurementText = recordType === 'measurements'
      ? [nextChest !== undefined ? `胸围${nextChest}cm` : '', nextWaist !== undefined ? `腰围${nextWaist}cm` : '', nextHip !== undefined ? `臀围${nextHip}cm` : ''].filter(Boolean).join(' ')
      : ''
    const submitNotes = [measurementText, notes.trim()].filter(Boolean).join('；')

    setSaving(true)
    try {
      const response = await fetch('/api/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          measuredAt: new Date(measuredAt).toISOString(),
          profileId,
          weight: recordType === 'weight' ? nextWeight : undefined,
          systolic: recordType === 'bloodPressure' ? nextSystolic : undefined,
          diastolic: recordType === 'bloodPressure' ? nextDiastolic : undefined,
          pulse: recordType === 'bloodPressure' ? nextPulse : undefined,
          notes: submitNotes,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || '保存失败')
      setRecords((current) => [data as HealthRecord, ...current])
      setWeight('')
      setSystolic('')
      setDiastolic('')
      setPulse('')
      setChest('')
      setWaist('')
      setHip('')
      setNotes('')
      setMeasuredAt(localDateTime())
      toast.success(recordType === 'weight' ? '体重已同步到云端' : recordType === 'bloodPressure' ? '血压已同步到云端' : '三围已同步到云端')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存失败')
    } finally {
      setSaving(false)
    }
  }

  async function deleteRecord(id: string) {
    try {
      const response = await fetch(`/api/health/${id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('删除失败')
      setRecords((current) => current.filter((record) => record.id !== id))
      toast.success('记录已从云端删除')
    } catch {
      toast.error('删除失败，请稍后重试')
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:px-8 lg:py-8">
      <HealthProfileGate profiles={profiles} profileId={profileId} loading={profileLoading} error={profileError} onSelect={setProfileId} onRetry={reloadProfiles}/>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <HeartPulse className="w-7 h-7 text-rose-500" />
            健康记录
          </h1>
          <p className="text-sm text-gray-500 mt-1">记录体重、血压、心率和胸围腰围臀围，先从简单好用的版本开始。</p>
        </div>
        {profileId && <ProfileSelect profiles={profiles} value={profileId} onChange={setProfileId}/>} 
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link href="/health/meals" className="group rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md md:p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-2xl ring-1 ring-orange-200">🍽️</div>
            <div className="min-w-0 flex-1">
              <div className="text-base font-bold text-gray-900">饮食照片与热量</div>
              <div className="mt-1 text-sm leading-6 text-gray-600">随手拍照保存，待换算提醒，手动填写后自动汇总每天热量</div>
            </div>
            <span className="hidden shrink-0 items-center rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors group-hover:bg-orange-700 md:inline-flex">进入&nbsp;→</span>
          </div>
          <span className="mt-4 block rounded-lg bg-orange-600 py-2.5 text-center text-sm font-semibold text-white shadow-sm md:hidden">进入</span>
        </Link>

        <Link href="/exercise" className="group rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md md:p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-2xl ring-1 ring-emerald-200">🏃</div>
            <div className="min-w-0 flex-1">
              <div className="text-base font-bold text-gray-900">USMC TRAINING</div>
              <div className="mt-1 text-sm leading-6 text-gray-600">俯卧撑、哑铃、平板支撑、跑步等多项训练，自动估算热量</div>
            </div>
            <span className="hidden shrink-0 items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors group-hover:bg-emerald-700 md:inline-flex">进入&nbsp;→</span>
          </div>
          <span className="mt-4 block rounded-lg bg-emerald-600 py-2.5 text-center text-sm font-semibold text-white shadow-sm md:hidden">进入</span>
        </Link>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          icon={<Scale className="w-5 h-5 text-blue-600" />}
          label="最近体重"
          value={latestWeight?.weight != null ? `${latestWeight.weight.toFixed(2)} kg` : '暂无'}
          detail={weightChange === null ? '记录两次后显示变化' : `较上次 ${weightChange >= 0 ? '+' : ''}${weightChange.toFixed(2)} kg`}
        />
        <SummaryCard
          icon={<Activity className="w-5 h-5 text-rose-600" />}
          label="最近血压"
          value={latestBloodPressure ? `${latestBloodPressure.systolic}/${latestBloodPressure.diastolic}` : '暂无'}
          detail={latestBloodPressure ? 'mmHg' : '等待第一次记录'}
        />
        <SummaryCard
          icon={<Activity className="w-5 h-5 text-emerald-600" />}
          label="最近三围"
          value={latestMeasurements?.waist != null ? `腰围 ${latestMeasurements.waist} cm` : '暂无'}
          detail={latestMeasurements ? `胸围 ${latestMeasurements.chest ?? '—'} · 臀围 ${latestMeasurements.hip ?? '—'} cm` : '等待第一次记录'}
        />
        <SummaryCard
          icon={<HeartPulse className="w-5 h-5 text-violet-600" />}
          label="最近心率"
          value={latestPulse?.pulse != null ? `${latestPulse.pulse} 次/分` : '暂无'}
          detail={latestPulse ? formatDateTime(latestPulse.measuredAt) : '等待第一次记录'}
        />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-5 space-y-4 h-fit">
          <div>
            <h2 className="font-semibold text-gray-900">新增记录</h2>
            <p className="text-xs text-gray-400 mt-1">体重、血压和三围分别记录，互不影响。</p>
          </div>

          <div className="grid grid-cols-3 rounded-lg bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setRecordType('weight')}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${recordType === 'weight' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              记录体重
            </button>
            <button
              type="button"
              onClick={() => setRecordType('bloodPressure')}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${recordType === 'bloodPressure' ? 'bg-white text-rose-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              记录血压
            </button>
            <button
              type="button"
              onClick={() => setRecordType('measurements')}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${recordType === 'measurements' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            >
              记录三围
            </button>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">测量时间</span>
            <input
              type="datetime-local"
              value={measuredAt}
              onChange={(event) => setMeasuredAt(event.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </label>

          {recordType === 'measurements' ? (
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">胸围（cm）</span>
                <input type="number" min="40" max="200" step="0.1" inputMode="decimal" placeholder="106" value={chest} onChange={(event) => setChest(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">腰围（cm）</span>
                <input type="number" min="40" max="200" step="0.1" inputMode="decimal" placeholder="97" value={waist} onChange={(event) => setWaist(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">臀围（cm）</span>
                <input type="number" min="40" max="200" step="0.1" inputMode="decimal" placeholder="98" value={hip} onChange={(event) => setHip(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100" />
              </label>
            </div>
          ) : recordType === 'weight' ? (
            <label className="block">
              <span className="text-sm font-medium text-gray-700">体重（kg）</span>
              <input
                type="number"
                min="20"
                max="400"
                step="0.01"
                inputMode="decimal"
                placeholder="例如 72.5"
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </label>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">收缩压</span>
                  <input type="number" min="50" max="260" inputMode="numeric" placeholder="高压" value={systolic} onChange={(event) => setSystolic(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">舒张压</span>
                  <input type="number" min="30" max="160" inputMode="numeric" placeholder="低压" value={diastolic} onChange={(event) => setDiastolic(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100" />
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">心率（可选，次/分）</span>
                <input type="number" min="25" max="240" inputMode="numeric" placeholder="例如 68" value={pulse} onChange={(event) => setPulse(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-100" />
              </label>
            </div>
          )}

          <label className="block">
            <span className="text-sm font-medium text-gray-700">备注</span>
            <textarea
              rows={3}
              placeholder="例如：早晨空腹、运动后、睡眠情况……"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-1 w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <button type="submit" disabled={saving || !profileId} className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:cursor-not-allowed disabled:bg-gray-300">
            {saving ? '正在同步…' : recordType === 'weight' ? '保存体重' : recordType === 'bloodPressure' ? '保存血压' : '保存三围'}
          </button>
        </form>

        <div className="space-y-6 min-w-0">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-gray-900">趋势时间范围</div>
              <div className="mt-0.5 text-xs text-gray-400">同时控制体重、血压和心率图表</div>
            </div>
            <select
              aria-label="选择健康趋势时间范围"
              value={trendRange}
              onChange={(event) => setTrendRange(event.target.value as '30' | '90' | 'all')}
              className="shrink-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="30">最近30天</option>
              <option value="90">最近90天</option>
              <option value="all">全部记录</option>
            </select>
          </div>

          <ChartCard title={`体重趋势（${trendRangeLabel}）`} empty={!chartData.some((item) => item.weight != null)}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 10, right: 18, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} width={42} />
                <Tooltip />
                <Line type="monotone" dataKey="weight" name="体重 kg" stroke="#2563eb" strokeWidth={2.5} connectNulls dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title={`三围趋势（${trendRangeLabel}）`} empty={!chartData.some((item) => item.chest != null || item.waist != null || item.hip != null)}>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 10, right: 18, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} width={42} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="chest" name="胸围 cm" stroke="#2563eb" strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="waist" name="腰围 cm" stroke="#059669" strokeWidth={2.5} connectNulls />
                <Line type="monotone" dataKey="hip" name="臀围 cm" stroke="#9333ea" strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title={`血压与心率趋势（${trendRangeLabel}）`} empty={!chartData.some((item) => item.systolic != null || item.pulse != null)}>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={chartData} margin={{ top: 10, right: 18, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11 }} width={42} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="systolic" name="收缩压" stroke="#dc2626" strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="diastolic" name="舒张压" stroke="#f97316" strokeWidth={2} connectNulls />
                <Line type="monotone" dataKey="pulse" name="心率" stroke="#7c3aed" strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-gray-500" />
          <h2 className="font-semibold text-gray-900">历史记录</h2>
          <span className="text-xs text-gray-400">共 {records.length} 条</span>
        </div>
        {loading ? (
          <div className="py-14 text-center text-sm text-gray-400">正在从云端读取…</div>
        ) : sortedRecords.length === 0 ? (
          <div className="py-14 text-center text-sm text-gray-400">还没有健康记录，先添加第一条吧。</div>
        ) : (
          <>
            <div className="divide-y divide-gray-100 md:hidden">
              {recentRecords.map((record) => <MobileHistoryRecord key={record.id} record={record} onDelete={deleteRecord} />)}
              {olderRecords.length > 0 && (
                <OlderRecordsToggle count={olderRecords.length} open={showOlderRecords} onToggle={() => setShowOlderRecords((value) => !value)} />
              )}
              {showOlderRecords && olderRecords.map((record) => <MobileHistoryRecord key={record.id} record={record} onDelete={deleteRecord} />)}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="text-left font-medium px-5 py-3">测量时间</th>
                  <th className="text-right font-medium px-4 py-3">体重</th>
                  <th className="text-right font-medium px-4 py-3">血压</th>
                  <th className="text-right font-medium px-4 py-3">心率</th>
                  <th className="text-left font-medium px-4 py-3">备注</th>
                  <th className="w-14 px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentRecords.map((record) => <DesktopHistoryRow key={record.id} record={record} onDelete={deleteRecord} />)}
                {olderRecords.length > 0 && (
                  <tr>
                    <td colSpan={6} className="p-0">
                      <OlderRecordsToggle count={olderRecords.length} open={showOlderRecords} onToggle={() => setShowOlderRecords((value) => !value)} />
                    </td>
                  </tr>
                )}
                {showOlderRecords && olderRecords.map((record) => <DesktopHistoryRow key={record.id} record={record} onDelete={deleteRecord} />)}
              </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <p className="text-xs text-gray-400 text-center pb-2">
        本页面用于个人记录和观察趋势，不提供医疗诊断。身体不适或数据异常时请咨询专业医务人员。
      </p>
    </div>
  )
}

function SummaryCard({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center gap-2 text-sm text-gray-500">{icon}{label}</div>
      <div className="mt-3 text-2xl font-bold text-gray-900">{value}</div>
      <div className="mt-1 text-xs text-gray-400">{detail}</div>
    </div>
  )
}

function OlderRecordsToggle({ count, open, onToggle }: { count: number; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} className="flex w-full items-center justify-between bg-gray-50 px-5 py-3 text-sm text-gray-600 hover:bg-gray-100">
      <span>{open ? '收起一周前的记录' : `一周前的记录（${count} 条）`}</span>
      {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
    </button>
  )
}

function MobileHistoryRecord({ record, onDelete }: { record: HealthRecord; onDelete: (id: string) => void }) {
  const isWeight = record.weight != null
  const measurements = parseMeasurements(record.notes)
  const isMeasurements = !isWeight && record.systolic == null && (measurements.chest != null || measurements.waist != null || measurements.hip != null)
  return (
    <article className="px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isWeight ? 'bg-blue-50 text-blue-700' : isMeasurements ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
              {isWeight ? '体重' : isMeasurements ? '三围' : '血压'}
            </span>
            <time className="text-xs text-gray-400">{formatDateTime(record.measuredAt)}</time>
          </div>
          <div className="mt-2 text-xl font-semibold text-gray-900">
            {isWeight ? `${record.weight!.toFixed(2)} kg` : isMeasurements ? `胸${measurements.chest ?? '—'} 腰${measurements.waist ?? '—'} 臀${measurements.hip ?? '—'} cm` : `${record.systolic}/${record.diastolic} mmHg`}
          </div>
          {record.pulse != null && <div className="mt-1 text-sm text-gray-500">心率 {record.pulse} 次/分</div>}
          {record.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-600">{record.notes}</p>}
        </div>
        <button type="button" onClick={() => onDelete(record.id)} title="删除记录" className="shrink-0 rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </article>
  )
}

function DesktopHistoryRow({ record, onDelete }: { record: HealthRecord; onDelete: (id: string) => void }) {
  return (
    <tr className="hover:bg-gray-50">
      <td className="px-5 py-3 text-gray-700 whitespace-nowrap">{formatDateTime(record.measuredAt)}</td>
      <td className="px-4 py-3 text-right font-mono">{record.weight != null ? `${record.weight.toFixed(2)} kg` : '—'}</td>
      <td className="px-4 py-3 text-right font-mono">{record.systolic != null && record.diastolic != null ? `${record.systolic}/${record.diastolic}` : '—'}</td>
      <td className="px-4 py-3 text-right font-mono">{record.pulse != null ? record.pulse : '—'}</td>
      <td className="px-4 py-3 text-gray-500 max-w-[320px] truncate">{record.notes || '—'}</td>
      <td className="px-4 py-3 text-right">
        <button type="button" onClick={() => onDelete(record.id)} title="删除记录" className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors">
          <Trash2 className="w-4 h-4" />
        </button>
      </td>
    </tr>
  )
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5">
      <h2 className="font-semibold text-gray-900 mb-4">{title}</h2>
      {empty ? (
        <div className="h-[260px] flex items-center justify-center text-sm text-gray-400">添加记录后显示趋势图</div>
      ) : children}
    </section>
  )
}
