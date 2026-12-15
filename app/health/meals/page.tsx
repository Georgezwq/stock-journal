'use client'

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, ChevronUp, ImageIcon, Loader2, RefreshCw, Plus, Trash2, Utensils } from 'lucide-react'
import toast from 'react-hot-toast'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ProfileSelect from '@/components/health/ProfileSelect'
import HealthProfileGate from '@/components/health/HealthProfileGate'
import { useHealthProfile } from '@/hooks/useHealthProfile'
import { newClientRequestId, reliableJson } from '@/lib/reliable-fetch'

type Nutrition = { totals: { calories: number } }
type Meal = { id: string; eatenAt: string; mealType: string; imageData?: string; status: string; nutritionJson?: string | null }
type CalorieEntryMode = 'kcal' | 'kilojoule'

const localDateTime = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const dayKey = (value: string) => new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
function getNutrition(meal: Meal): Nutrition | null { try { return meal.nutritionJson ? JSON.parse(meal.nutritionJson) : null } catch { return null } }
function getPhotos(meal: Meal): string[] { if (!meal.imageData) return []; if (meal.imageData.startsWith('data:image/')) return [meal.imageData]; try { const value = JSON.parse(meal.imageData); return Array.isArray(value) ? value : [] } catch { return [] } }
async function compress(file: File) { const bitmap = await createImageBitmap(file); const scale = Math.min(1, 720 / Math.max(bitmap.width, bitmap.height)); const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale); canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close(); return canvas.toDataURL('image/jpeg', .58) }
function kilojoulesToKilocalories(kilojoulesPer100g: number, grams: number) { return kilojoulesPer100g * grams / 100 / 4.184 }

export default function MealsPage() {
  const { profiles, profileId, setProfileId, profileLoading, profileError, reloadProfiles } = useHealthProfile()
  const [meals, setMeals] = useState<Meal[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [mealPhotos, setMealPhotos] = useState<Record<string, string[]>>({})
  const [photoLoading, setPhotoLoading] = useState<string | null>(null)
  const [images, setImages] = useState<string[]>([])
  const [eatenAt, setEatenAt] = useState(localDateTime)
  const [mealType, setMealType] = useState('加餐')
  const [calories, setCalories] = useState('')
  const [calorieEntryMode, setCalorieEntryMode] = useState<CalorieEntryMode>('kcal')
  const [kilojoulesPer100g, setKilojoulesPer100g] = useState('')
  const [foodGrams, setFoodGrams] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pendingOnly, setPendingOnly] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [openDays, setOpenDays] = useState<Set<string>>(() => new Set([dayKey(new Date().toISOString())]))
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const appendRef = useRef<HTMLInputElement>(null)
  const appendMealIdRef = useRef<string | null>(null)
  const [addingPhotos, setAddingPhotos] = useState(false)

  async function loadMeals() {
    if (!profileId) return
    setLoading(true)
    setLoadError('')
    try {
      setMeals(await reliableJson<Meal[]>(`/api/meals?profileId=${profileId}`))
    } catch (error) {
      const message = error instanceof Error ? error.message : '读取失败'
      setLoadError(message)
      toast.error(message)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    void loadMeals()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId])

  const pendingCount = meals.filter(meal => meal.status !== 'CONFIRMED').length
  const visible = pendingOnly ? meals.filter(meal => meal.status !== 'CONFIRMED') : meals
  const today = dayKey(new Date().toISOString())
  const todayMeals = meals.filter(meal => dayKey(meal.eatenAt) === today)
  const todayCalories = useMemo(() => todayMeals.reduce((sum, meal) => sum + (meal.status === 'CONFIRMED' ? getNutrition(meal)?.totals.calories || 0 : 0), 0), [todayMeals])
  const dayGroups = useMemo(() => {
    const groups = new Map<string, Meal[]>()
    visible.forEach(meal => { const key = dayKey(meal.eatenAt); groups.set(key, [...(groups.get(key) || []), meal]) })
    return Array.from(groups, ([date, items]) => ({ date, items, calories: items.reduce((sum, meal) => sum + (meal.status === 'CONFIRMED' ? getNutrition(meal)?.totals.calories || 0 : 0), 0) }))
  }, [visible])
  const chartData = useMemo(() => {
    const totals = new Map<string, number>()
    meals.forEach(meal => { if (meal.status === 'CONFIRMED') { const key = dayKey(meal.eatenAt); totals.set(key, (totals.get(key) || 0) + (getNutrition(meal)?.totals.calories || 0)) } })
    return Array.from(totals, ([date, calories]) => ({ date, label: date.slice(5), calories: Math.round(calories) })).sort((a, b) => a.date.localeCompare(b.date)).slice(-14)
  }, [meals])
  const convertedCalories = useMemo(() => {
    const kilojoules = Number(kilojoulesPer100g)
    const grams = Number(foodGrams)
    return kilojoules > 0 && grams > 0 ? kilojoulesToKilocalories(kilojoules, grams) : 0
  }, [kilojoulesPer100g, foodGrams])
  const caloriesToSave = calorieEntryMode === 'kcal' ? Number(calories) : convertedCalories
  const canSaveCalories = Number.isFinite(caloriesToSave) && caloriesToSave > 0 && caloriesToSave <= 10000

  function toggleDay(date: string) { setOpenDays(current => { const next = new Set(current); next.has(date) ? next.delete(date) : next.add(date); return next }) }

  async function toggle(meal: Meal) {
    if (expanded === meal.id) { setExpanded(null); return }
    setExpanded(meal.id)
    setCalories(getNutrition(meal)?.totals.calories?.toString() || '')
    setCalorieEntryMode('kcal')
    setKilojoulesPer100g('')
    setFoodGrams('')
    if (mealPhotos[meal.id] || meal.imageData) return
    setPhotoLoading(meal.id)
    try {
      const data = await reliableJson<Meal>(`/api/meals/${meal.id}`, { timeoutMs: 30_000 })
      setMealPhotos(current => ({ ...current, [meal.id]: getPhotos(data) }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '照片读取失败')
    } finally {
      setPhotoLoading(current => current === meal.id ? null : current)
    }
  }

  async function chooseImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setBusy(true)
    try { const next = await Promise.all(files.slice(0, 8).map(compress)); setImages(current => [...current, ...next].slice(0, 8)) }
    catch { toast.error('部分照片读取失败') }
    finally { event.target.value = ''; setBusy(false) }
  }

  async function appendImages(event: ChangeEvent<HTMLInputElement>) {
    const mealId = appendMealIdRef.current
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!mealId || !files.length) return
    setAddingPhotos(true)
    try {
      const next = await Promise.all(files.slice(0, 8).map(compress))
      await reliableJson(`/api/meals/${mealId}`, { method: 'PATCH', body: { images: next }, attempts: 3, timeoutMs: 45_000 })
      setMealPhotos(current => ({ ...current, [mealId]: [...(current[mealId] || []), ...next].slice(0, 16) }))
      toast.success(`已添加 ${next.length} 张照片`)
    } catch (error) { toast.error(error instanceof Error ? error.message : '添加照片失败') }
    finally { setAddingPhotos(false) }
  }

  async function upload(event: FormEvent) {
    event.preventDefault()
    if (!images.length) return toast.error('请先拍照或选择照片')
    setBusy(true)
    try {
      const submittedImages = images
      const data = await reliableJson<Meal>('/api/meals', { method: 'POST', body: { profileId, images, eatenAt: new Date(eatenAt).toISOString(), mealType, clientRequestId: newClientRequestId() }, attempts: 3, timeoutMs: 45_000 })
      setMeals(current => [data, ...current]); setMealPhotos(current => ({ ...current, [data.id]: submittedImages })); setImages([]); setEatenAt(localDateTime()); setExpanded(data.id); setCalories('')
      toast.success('饮食记录已保存')
    } catch (error) { toast.error(error instanceof Error ? error.message : '保存失败') }
    finally { setBusy(false) }
  }

  async function save(event: FormEvent, meal: Meal) {
    event.preventDefault()
    if (!canSaveCalories) return toast.error(calorieEntryMode === 'kcal' ? '请填写有效热量' : '请填写每100克千焦数和实际重量')
    const finalCalories = Math.round(caloriesToSave * 10) / 10
    setBusy(true)
    try {
      const data = await reliableJson<Meal>(`/api/meals/${meal.id}`, { method: 'PATCH', body: { calories: finalCalories } })
      setMeals(current => current.map(item => item.id === meal.id ? data : item)); setExpanded(null); setCalories(''); setKilojoulesPer100g(''); setFoodGrams('')
      toast.success('热量已保存')
    } catch (error) { toast.error(error instanceof Error ? error.message : '保存失败') }
    finally { setBusy(false) }
  }

  async function remove(id: string) {
    if ((await fetch(`/api/meals/${id}`, { method: 'DELETE' })).ok) { setMeals(current => current.filter(meal => meal.id !== id)); setExpanded(null); setConfirmDeleteId(null) }
  }

  return <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-5">
    <HealthProfileGate profiles={profiles} profileId={profileId} loading={profileLoading} error={profileError} onSelect={setProfileId} onRetry={reloadProfiles}/>
    <header>
      <div className="flex items-center justify-between gap-3"><Link href="/health" className="text-sm text-gray-500 inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4"/>健康记录</Link>{profileId && <ProfileSelect profiles={profiles} value={profileId} onChange={setProfileId}/>}</div>
      <div className="flex items-end justify-between gap-3 mt-1"><div><h1 className="text-2xl font-bold flex items-center gap-2"><Utensils className="text-orange-500"/>饮食与热量</h1><p className="text-sm text-gray-500">拍照留存，有空再填写热量</p></div><div className="text-right shrink-0"><b className="text-xl text-orange-600">{Math.round(todayCalories)} 千卡</b><div className="text-xs text-gray-500">今日合计</div></div></div>
    </header>

    <form onSubmit={upload} className="bg-white border rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex justify-between"><h2 className="font-semibold">新建饮食记录</h2>{pendingCount > 0 && <span className="text-xs text-amber-700 bg-amber-50 px-2 py-1 rounded-full">{pendingCount} 条待换算</span>}</div>
      <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => cameraRef.current?.click()} className="rounded-xl border-2 border-dashed border-orange-200 bg-orange-50 py-5 text-orange-700 flex flex-col items-center gap-1"><Camera className="w-7 h-7"/><span className="text-sm">拍照上传</span></button><button type="button" onClick={() => galleryRef.current?.click()} className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50 py-5 text-blue-700 flex flex-col items-center gap-1"><ImageIcon className="w-7 h-7"/><span className="text-sm">从相册添加</span></button></div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={chooseImages}/><input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={chooseImages}/><input ref={appendRef} type="file" accept="image/*" multiple className="hidden" onChange={appendImages}/>
      {images.length > 0 && <div><div className="flex justify-between text-sm mb-2"><b>已添加 {images.length} 张</b><button type="button" onClick={() => setImages([])} className="text-red-500">全部清除</button></div><div className="grid grid-cols-4 gap-2">{images.map((source, index) => <div key={index} className="relative aspect-square"><img src={source} alt={`食物 ${index + 1}`} className="w-full h-full object-cover rounded-lg"/><button type="button" onClick={() => setImages(value => value.filter((_, current) => current !== index))} className="absolute -right-1 -top-1 bg-black/70 text-white rounded-full w-5 h-5 text-xs">×</button></div>)}</div></div>}
      <div className="grid grid-cols-[88px_auto] justify-start gap-2"><select value={mealType} onChange={event => setMealType(event.target.value)} className="w-full min-w-0 border rounded-lg px-2 py-2"><option>早餐</option><option>午餐</option><option>晚餐</option><option>加餐</option><option>饮料</option><option>其他</option></select><label className="relative w-fit overflow-hidden border rounded-lg bg-white px-2 py-2 text-sm text-gray-700 whitespace-nowrap"><span>{eatenAt.slice(0, 10).replaceAll('-', '/')} {eatenAt.slice(11, 16)}</span><input aria-label="日期和时间" type="datetime-local" value={eatenAt} onChange={event => setEatenAt(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"/></label></div>
      <button disabled={busy || !images.length} className="w-full rounded-lg bg-orange-500 text-white py-2.5 font-medium disabled:opacity-50 flex justify-center gap-2">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <Camera className="w-4 h-4"/>}保存这一条（{images.length} 张）</button>
    </form>

    <section className="bg-white border rounded-2xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3"><div><h2 className="font-semibold">每日热量趋势</h2><p className="text-xs text-gray-500">最近 14 个有记录的日期</p></div>{chartData.length > 1 && <span className="text-xs text-gray-400">单位：千卡</span>}</div>
      {chartData.length ? <div className="h-48 -ml-3"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tick={{ fontSize: 11 }}/><YAxis width={42} tick={{ fontSize: 11 }}/><Tooltip formatter={(value) => [`${value} 千卡`, '摄入热量']}/><Line type="monotone" dataKey="calories" stroke="#f97316" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }}/></LineChart></ResponsiveContainer></div> : <Empty text="换算热量后，这里会出现每日趋势"/>}
    </section>

    <section className="bg-white border rounded-2xl overflow-hidden shadow-sm">
      <div className="px-4 py-3 font-semibold border-b flex justify-between"><span>饮食记录</span><button onClick={() => setPendingOnly(value => !value)} className={`text-xs rounded-full px-3 py-1 ${pendingOnly ? 'bg-amber-500 text-white' : 'bg-gray-100'}`}>{pendingOnly ? '仅看待换算' : '全部记录'}</button></div>
      {loading ? <Empty text="读取中…"/> : loadError ? <div className="p-6 text-center"><p className="text-sm text-red-600">饮食记录加载失败</p><button type="button" onClick={() => void loadMeals()} className="mx-auto mt-3 flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2.5 text-sm font-medium text-white"><RefreshCw className="h-4 w-4"/>重新加载</button></div> : !dayGroups.length ? <Empty text="这里还没有记录"/> : dayGroups.map(group => {
        const dayOpen = openDays.has(group.date)
        return <div key={group.date} className="border-b last:border-b-0">
          <button onClick={() => toggleDay(group.date)} className="w-full px-4 py-3 bg-gray-50 flex items-center text-left gap-2">
            <div className="flex-1"><b>{group.date === today ? '今天' : group.date}</b><span className="ml-2 text-xs text-gray-500">{group.items.length} 条记录</span></div><b className="text-orange-600">{Math.round(group.calories)} 千卡</b>{dayOpen ? <ChevronUp className="w-5 h-5 text-gray-400"/> : <ChevronDown className="w-5 h-5 text-gray-400"/>}
          </button>
          {dayOpen && group.items.map(meal => {
            const nutrition = getNutrition(meal), photos = mealPhotos[meal.id] || getPhotos(meal), isOpen = expanded === meal.id, confirmed = meal.status === 'CONFIRMED', loadingPhotos = photoLoading === meal.id
            return <article key={meal.id} className="border-t">
              <button onClick={() => toggle(meal)} className={`w-full px-4 py-3 flex items-center gap-3 text-left ${isOpen ? 'bg-orange-50' : ''}`}>
                {!confirmed && (photos[0] ? <img src={photos[0]} className="w-12 h-12 rounded-lg object-cover shrink-0" alt="食物"/> : <span className="w-12 h-12 rounded-lg bg-orange-100 text-orange-400 flex items-center justify-center shrink-0"><ImageIcon className="w-5 h-5"/></span>)}
                <div className="min-w-0 flex-1"><div className="font-medium">{meal.mealType} · {confirmed ? `${Math.round(nutrition?.totals.calories || 0)} 千卡` : '待换算'}</div><div className="text-xs text-gray-500">{new Date(meal.eatenAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}{!confirmed && (photos.length ? ` · ${photos.length} 张照片` : ' · 点开查看照片')}</div></div>
                {isOpen ? <ChevronUp className="w-5 h-5 text-gray-400"/> : <ChevronDown className="w-5 h-5 text-gray-400"/>}
              </button>
              {isOpen && <div className="px-4 pb-4 bg-orange-50/40 space-y-3">
                {loadingPhotos ? <div className="py-5 flex items-center justify-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin"/>照片读取中…</div> : <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{photos.map((source, index) => <img key={index} src={source} className="w-full aspect-square object-cover rounded-xl" alt={`记录照片 ${index + 1}`}/>)}<button type="button" disabled={addingPhotos || photos.length >= 16} onClick={() => { appendMealIdRef.current = meal.id; appendRef.current?.click() }} className="w-full aspect-square rounded-xl border-2 border-dashed border-orange-300 bg-white text-orange-600 flex flex-col items-center justify-center gap-1 disabled:opacity-50">{addingPhotos ? <Loader2 className="w-6 h-6 animate-spin"/> : <Plus className="w-6 h-6"/>}<span className="text-xs">添加照片</span></button></div>}
                <form onSubmit={event => save(event, meal)} className="space-y-3">
                  <div>
                    <div className="mb-1.5 text-sm font-medium">热量录入方式</div>
                    <div className="grid grid-cols-2 rounded-xl bg-gray-100 p-1" role="group" aria-label="热量录入方式">
                      <button type="button" onClick={() => setCalorieEntryMode('kcal')} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${calorieEntryMode === 'kcal' ? 'bg-white text-orange-700 shadow-sm' : 'text-gray-600'}`}>直接输入千卡</button>
                      <button type="button" onClick={() => setCalorieEntryMode('kilojoule')} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${calorieEntryMode === 'kilojoule' ? 'bg-white text-orange-700 shadow-sm' : 'text-gray-600'}`}>按千焦换算</button>
                    </div>
                  </div>
                  {calorieEntryMode === 'kcal' ? <label className="block"><span className="text-sm font-medium">总热量（千卡）</span><input type="number" min="0" max="10000" step="0.1" value={calories} onChange={event => setCalories(event.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2.5" placeholder="例如：286"/></label> : <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className="text-sm font-medium">每100克</span><div className="relative mt-1"><input type="number" min="0" max="50000" step="0.1" value={kilojoulesPer100g} onChange={event => setKilojoulesPer100g(event.target.value)} className="w-full border rounded-lg px-3 py-2.5 pr-10" placeholder="例如 1680"/><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">kJ</span></div></label>
                      <label><span className="text-sm font-medium">实际吃了</span><div className="relative mt-1"><input type="number" min="0" max="10000" step="0.1" value={foodGrams} onChange={event => setFoodGrams(event.target.value)} className="w-full border rounded-lg px-3 py-2.5 pr-8" placeholder="例如 45"/><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">g</span></div></label>
                    </div>
                    <div className={`rounded-xl border px-3 py-2.5 text-sm ${convertedCalories > 0 ? 'border-orange-200 bg-orange-50 text-orange-900' : 'border-gray-200 bg-white text-gray-500'}`}>
                      {convertedCalories > 0 ? <>换算结果：约 <b className="text-base">{convertedCalories.toFixed(1)} 千卡</b><div className="mt-0.5 text-xs text-gray-500">{kilojoulesPer100g} kJ × {foodGrams} g ÷ 100 ÷ 4.184</div></> : '填写包装上的每100克千焦数和实际食用重量，即时换算'}
                    </div>
                  </div>}
                  <button disabled={busy || !canSaveCalories} className="w-full bg-green-600 text-white rounded-lg px-4 py-2.5 font-medium disabled:opacity-50 flex items-center justify-center gap-1">{busy ? <Loader2 className="w-4 h-4 animate-spin"/> : <CheckCircle2 className="w-4 h-4"/>}保存{canSaveCalories ? `（${caloriesToSave.toFixed(1)} 千卡）` : ''}</button>
                </form>
                {confirmDeleteId === meal.id ? <div className="flex items-center gap-3"><span className="text-sm text-red-600">确定删除整条记录吗？</span><button onClick={() => remove(meal.id)} className="text-sm bg-red-500 text-white rounded-lg px-3 py-1.5">确定删除</button><button onClick={() => setConfirmDeleteId(null)} className="text-sm bg-gray-100 rounded-lg px-3 py-1.5">取消</button></div> : <button onClick={() => setConfirmDeleteId(meal.id)} className="text-sm text-red-500 flex items-center gap-1"><Trash2 className="w-4 h-4"/>删除记录</button>}
              </div>}
            </article>
          })}
        </div>
      })}
    </section>
  </div>
}

function Empty({ text }: { text: string }) { return <div className="p-6 text-center text-gray-400">{text}</div> }
