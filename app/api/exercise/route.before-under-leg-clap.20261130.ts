import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'
import type { Prisma } from '@prisma/client'

function optionalInt(value: unknown) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isInteger(number) && number >= 0 ? number : NaN
}

const exerciseTypes = ['pushups', 'squats', 'abwheel', 'halfAbwheel', 'dumbbellCurl5', 'dumbbellCurl10', 'dumbbellReverseFly5', 'dumbbellReverseFly10', 'powerTwister30', 'plank', 'run3k', 'run5k', 'run10k', 'situps', 'pullups', 'burpees', 'jumpingjacks'] as const
type ExerciseType = typeof exerciseTypes[number]

function estimateCalories(type: ExerciseType, value: number, weight: number) {
  if (type === 'plank') return value * 4 * weight / 70
  if (type === 'run3k') return 3 * weight
  if (type === 'run5k') return 5 * weight
  if (type === 'run10k') return 10 * weight
  const perRep = { pushups: 0.35, squats: 0.32, abwheel: 0.5, halfAbwheel: 0.3, dumbbellCurl5: 0.12, dumbbellCurl10: 0.18, dumbbellReverseFly5: 0.25, dumbbellReverseFly10: 0.4, powerTwister30: 0.4, situps: 0.3, pullups: 1, burpees: 0.8, jumpingjacks: 0.2 } as const
  return value * perRep[type]
}

export async function GET(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const profileId = request.nextUrl.searchParams.get('profileId')
  if (!profileId) return NextResponse.json([])
  return NextResponse.json(await prisma.exerciseRecord.findMany({ where: { profileId }, include: { sets: { orderBy: { recordedAt: 'desc' } } }, orderBy: { date: 'desc' } }))
}

export async function POST(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const body = await request.json()
  if (!body.profileId) return NextResponse.json({ error: '请选择人物' }, { status: 400 })
  const date = new Date(`${body.date}T00:00:00.000Z`)
  const exerciseType = exerciseTypes.includes(body.exerciseType) ? body.exerciseType as ExerciseType : 'pushups'
  const value = Number(body.value ?? body.pushups)
  if (Number.isNaN(date.getTime())) return NextResponse.json({ error: '日期无效' }, { status: 400 })
  if (!Number.isFinite(value) || value <= 0) return NextResponse.json({ error: '请输入有效的训练数据' }, { status: 400 })
  if (!['plank', 'run3k', 'run5k', 'run10k'].includes(exerciseType) && !Number.isInteger(value)) return NextResponse.json({ error: '次数必须是整数' }, { status: 400 })
  const latestWeight = await prisma.healthRecord.findFirst({ where: { profileId: body.profileId, weight: { not: null } }, orderBy: { measuredAt: 'desc' }, select: { weight: true } })
  const calories = estimateCalories(exerciseType, value, latestWeight?.weight ?? 70)
  const pushups = exerciseType === 'pushups' ? Math.trunc(value) : 0
  const record = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const daily = await tx.exerciseRecord.upsert({ where: { profileId_date: { profileId: body.profileId, date } }, update: { pushups: { increment: pushups } }, create: { profileId: body.profileId, date, pushups } })
    await tx.exerciseSet.create({ data: { recordId: daily.id, count: pushups || 0, exerciseType, value, calories } })
    return tx.exerciseRecord.findUniqueOrThrow({ where: { id: daily.id }, include: { sets: { orderBy: { recordedAt: 'desc' } } } })
  })
  return NextResponse.json(record)
}
