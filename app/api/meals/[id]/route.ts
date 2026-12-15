import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const meal = await prisma.meal.findUnique({
    where: { id: params.id },
    select: { id: true, imageData: true },
  })
  if (!meal) return NextResponse.json({ error: '记录不存在' }, { status: 404 })
  return NextResponse.json(meal)
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  // Selecting only the id avoids loading the meal's large photo payload merely
  // to verify that the record exists.
  const found = await prisma.meal.findUnique({ where: { id: params.id }, select: { id: true } })
  if (!found) return NextResponse.json({ error: '记录不存在' }, { status: 404 })
  const body = await request.json()
  if (Array.isArray(body.images)) {
    const images = body.images
    if (images.length < 1 || images.length > 8 || images.some((image: unknown) => typeof image !== 'string' || !image.startsWith('data:image/'))) return NextResponse.json({ error: '照片无效' }, { status: 400 })
    const existing = await prisma.meal.findUnique({ where: { id: params.id }, select: { imageData: true } })
    let current: string[] = []
    if (existing?.imageData?.startsWith('data:image/')) current = [existing.imageData]
    else { try { const value = JSON.parse(existing?.imageData || '[]'); if (Array.isArray(value)) current = value } catch {} }
    const merged = [...current, ...images].slice(0, 16)
    const imageData = JSON.stringify(merged)
    if (imageData.length > 8_000_000) return NextResponse.json({ error: '这组照片总量过大，请减少照片后重试' }, { status: 413 })
    await prisma.meal.update({ where: { id: params.id }, data: { imageData } })
    return NextResponse.json({ id: params.id, photoCount: merged.length })
  }
  const calories = Number(body.calories)
  if (!Number.isFinite(calories) || calories < 0 || calories > 10000) return NextResponse.json({ error: '请输入有效热量' }, { status: 400 })
  const numberOrZero = (value: unknown) => { const number = Number(value); return Number.isFinite(number) && number >= 0 ? number : 0 }
  const nutrition = { reply: '手动录入', foods: [], totals: { calories, protein: numberOrZero(body.protein), carbs: numberOrZero(body.carbs), fat: numberOrZero(body.fat) }, confidence: '手动填写', notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '' }
  // Return only list data. The browser already has the photo and should not
  // download it again after saving a calorie value.
  const meal = await prisma.meal.update({
    where: { id: params.id },
    data: { status: 'CONFIRMED', nutritionJson: JSON.stringify(nutrition) },
    select: {
      id: true,
      eatenAt: true,
      mealType: true,
      status: true,
      nutritionJson: true,
      createdAt: true,
      updatedAt: true,
    },
  })
  return NextResponse.json(meal)
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  await prisma.meal.deleteMany({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
