import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'

export async function GET(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const profileId = request.nextUrl.searchParams.get('profileId')
  if (!profileId) return NextResponse.json([])
  // Keep the list response small. Photos are large base64 strings and are loaded
  // from /api/meals/[id] only when the user expands a record.
  const meals = await prisma.meal.findMany({
    where: { profileId },
    select: {
      id: true,
      eatenAt: true,
      mealType: true,
      status: true,
      nutritionJson: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { eatenAt: 'desc' },
    // ~20 entries/day, so 1000 covers roughly 50 days of history.
    take: 1000,
  })
  return NextResponse.json(meals)
}

export async function POST(request: NextRequest) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const body = await request.json()
  const eatenAt = new Date(body.eatenAt)
  const images = Array.isArray(body.images) ? body.images : [body.imageData]
  if (Number.isNaN(eatenAt.getTime()) || images.length < 1 || images.length > 8 || images.some((image: unknown) => typeof image !== 'string' || !image.startsWith('data:image/'))) return NextResponse.json({ error: '照片或时间无效' }, { status: 400 })
  const imageData = JSON.stringify(images)
  if (imageData.length > 4_000_000) return NextResponse.json({ error: '这组照片总量过大，请减少照片后重试' }, { status: 413 })
  if (!body.profileId) return NextResponse.json({ error: '请选择人物' }, { status: 400 })
  const clientRequestId = typeof body.clientRequestId === 'string' && body.clientRequestId.length <= 100 ? body.clientRequestId : null
  // Do not echo the large base64 payload back to the browser after upload.
  const select = { id: true, eatenAt: true, mealType: true, status: true, nutritionJson: true, createdAt: true, updatedAt: true } as const
  try {
    const meal = await prisma.meal.create({
      data: { profileId: body.profileId, eatenAt, mealType: String(body.mealType || '其他').slice(0, 20), imageData, status: 'PENDING', clientRequestId },
      select,
    })
    return NextResponse.json(meal, { status: 201 })
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    if (code === 'P2002' && clientRequestId) {
      const existing = await prisma.meal.findUnique({ where: { clientRequestId }, select })
      if (existing) return NextResponse.json(existing)
    }
    throw error
  }
}
