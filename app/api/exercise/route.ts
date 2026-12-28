import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'
import type { Prisma } from '@prisma/client'

export const preferredRegion = 'sin1'

function optionalInt(value: unknown) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isInteger(number) && number >= 0 ? number : NaN
}

const exerciseTypes = ['pushups', 'squats', 'underLegClap', 'highKneeUnderLegClap', 'heavyBagPunch', 'ammoCanLift10', 'farmerCarry20', 'suitcaseCarry10', 'abwheel', 'halfAbwheel', 'dumbbellCurl5', 'dumbbellCurl10', 'dumbbellReverseFly5', 'dumbbellReverseFly10', 'dumbbellFloorFly5', 'dumbbellFloorFly10', 'dumbbellFloorPress5', 'dumbbellFloorPress10', 'dumbbellOverheadTriceps5', 'dumbbellOverheadTriceps10', 'oneArmDumbbellRow5', 'oneArmDumbbellRow10', 'hammerCurl5', 'hammerCurl10', 'seatedDumbbellPress5', 'seatedDumbbellPress10', 'lateralRaise5', 'lateralRaise10', 'seatedReverseFly5', 'seatedReverseFly10', 'deadBug', 'gluteBridge', 'sideLegRaise', 'seatedSquat', 'seatedKneeExtension', 'birdDog', 'powerTwister30', 'plank', 'run1k', 'run2k', 'run3k', 'run5k', 'run10k', 'runCustom', 'runWalk1km', 'situps', 'pullups', 'pullupsOverhand', 'burpees', 'jumpingjacks', 'crossKneeTouch', 'kneePressDown', 'singleLegGluteBridge', 'wallSit'] as const
type ExerciseType = typeof exerciseTypes[number]

function estimateCalories(type: ExerciseType, value: number, weight: number) {
  if (type === 'heavyBagPunch') return value * 0.15 * weight / 80.7
  if (type === 'ammoCanLift10') return value * 0.4
  if (type === 'farmerCarry20') return value * 6 * weight / 80.7
  if (type === 'suitcaseCarry10') return value * 5 * weight / 80.7
  if (type === 'plank') return value * 4 * weight / 70
  if (type === 'wallSit') return value / 60 * 5 * weight / 70
  if (type === 'run1k') return weight
  if (type === 'run2k') return 2 * weight
  if (type === 'run3k') return 3 * weight
  if (type === 'run5k') return 5 * weight
  if (type === 'run10k') return 10 * weight
  if (type === 'runCustom') return value * weight
  if (type === 'runWalk1km') return weight
  const perRep = { pushups: 0.35, squats: 0.32, underLegClap: 0.18, highKneeUnderLegClap: 0.25, abwheel: 0.5, halfAbwheel: 0.3, dumbbellCurl5: 0.12, dumbbellCurl10: 0.18, dumbbellReverseFly5: 0.25, dumbbellReverseFly10: 0.4, dumbbellFloorFly5: 0.25, dumbbellFloorFly10: 0.4, dumbbellFloorPress5: 0.28, dumbbellFloorPress10: 0.42, dumbbellOverheadTriceps5: 0.2, dumbbellOverheadTriceps10: 0.3, oneArmDumbbellRow5: 0.16, oneArmDumbbellRow10: 0.24, hammerCurl5: 0.14, hammerCurl10: 0.21, seatedDumbbellPress5: 0.25, seatedDumbbellPress10: 0.38, lateralRaise5: 0.2, lateralRaise10: 0.3, seatedReverseFly5: 0.22, seatedReverseFly10: 0.33, deadBug: 0.18, gluteBridge: 0.25, singleLegGluteBridge: 0.35, sideLegRaise: 0.18, seatedSquat: 0.3, seatedKneeExtension: 0.16, birdDog: 0.18, powerTwister30: 0.4, situps: 0.3, pullups: 1, pullupsOverhand: 1, burpees: 0.8, jumpingjacks: 0.2, crossKneeTouch: 0.15, kneePressDown: 0.15 } as const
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
  const clientRequestId = typeof body.clientRequestId === 'string' && body.clientRequestId.length <= 100 ? body.clientRequestId : null
  if (Number.isNaN(date.getTime())) return NextResponse.json({ error: '日期无效' }, { status: 400 })
  if (!Number.isFinite(value) || value <= 0) return NextResponse.json({ error: '请输入有效的训练数据' }, { status: 400 })
  if (!['plank', 'farmerCarry20', 'suitcaseCarry10', 'runCustom'].includes(exerciseType) && !Number.isInteger(value)) return NextResponse.json({ error: '次数必须是整数' }, { status: 400 })
  const needsWeight = exerciseType === 'heavyBagPunch' || exerciseType === 'farmerCarry20' || exerciseType === 'suitcaseCarry10' || exerciseType === 'plank' || exerciseType === 'wallSit' || exerciseType === 'run1k' || exerciseType === 'run2k' || exerciseType === 'run3k' || exerciseType === 'run5k' || exerciseType === 'run10k' || exerciseType === 'runCustom' || exerciseType === 'runWalk1km'
  const latestWeight = needsWeight ? await prisma.healthRecord.findFirst({ where: { profileId: body.profileId, weight: { not: null } }, orderBy: { measuredAt: 'desc' }, select: { weight: true } }) : null
  const calories = estimateCalories(exerciseType, value, latestWeight?.weight ?? 70)
  const pushups = exerciseType === 'pushups' ? Math.trunc(value) : 0
  try {
    const record = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const daily = await tx.exerciseRecord.upsert({ where: { profileId_date: { profileId: body.profileId, date } }, update: { pushups: { increment: pushups } }, create: { profileId: body.profileId, date, pushups } })
      const set = await tx.exerciseSet.create({ data: { recordId: daily.id, count: pushups || 0, exerciseType, value, calories, clientRequestId } })
      return { id: daily.id, date: daily.date, pushups: daily.pushups, sets: [set], incremental: true }
    })
    return NextResponse.json(record)
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    if (code === 'P2002' && clientRequestId) {
      const set = await prisma.exerciseSet.findUnique({ where: { clientRequestId }, include: { record: true } })
      if (set) return NextResponse.json({ id: set.record.id, date: set.record.date, pushups: set.record.pushups, sets: [{ id: set.id, count: set.count, exerciseType: set.exerciseType, value: set.value, calories: set.calories, recordedAt: set.recordedAt }], incremental: true })
    }
    throw error
  }
}
