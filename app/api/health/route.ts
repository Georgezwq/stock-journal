import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'

function optionalNumber(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export async function GET(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const profileId = request.nextUrl.searchParams.get('profileId')
  if (!profileId) return NextResponse.json([])

  const records = await prisma.healthRecord.findMany({
    where: { profileId },
    orderBy: { measuredAt: 'desc' },
  })
  return NextResponse.json(records)
}

export async function POST(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })

  const body = await request.json()
  if (!body.profileId) return NextResponse.json({ error: '请选择人物' }, { status: 400 })
  const measuredAt = new Date(body.measuredAt)
  const weight = optionalNumber(body.weight)
  const systolic = optionalNumber(body.systolic)
  const diastolic = optionalNumber(body.diastolic)
  const pulse = optionalNumber(body.pulse)

  if (Number.isNaN(measuredAt.getTime())) {
    return NextResponse.json({ error: '测量时间无效' }, { status: 400 })
  }
  const hasNotes = typeof body.notes === 'string' && body.notes.trim().length > 0
  if (weight === null && systolic === null && diastolic === null && pulse === null && !hasNotes) {
    return NextResponse.json({ error: '请至少填写一项健康数据' }, { status: 400 })
  }
  if ((systolic === null) !== (diastolic === null)) {
    return NextResponse.json({ error: '血压需要同时填写收缩压和舒张压' }, { status: 400 })
  }

  const record = await prisma.healthRecord.create({
    data: {
      profileId: body.profileId,
      measuredAt,
      weight,
      systolic: systolic === null ? null : Math.round(systolic),
      diastolic: diastolic === null ? null : Math.round(diastolic),
      pulse: pulse === null ? null : Math.round(pulse),
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) || null : null,
    },
  })
  return NextResponse.json(record, { status: 201 })
}
