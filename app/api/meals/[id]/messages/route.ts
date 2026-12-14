import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { analyzeMeal } from '@/lib/meal-ai'

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: '请先登录' }, { status: 401 })
  const body = await request.json()
  const content = typeof body.content === 'string' ? body.content.trim().slice(0, 1000) : ''
  if (!content) return NextResponse.json({ error: '请输入补充说明' }, { status: 400 })
  const meal = await prisma.meal.findFirst({ where: { id: params.id, userId: session.user.id }, include: { messages: { orderBy: { createdAt: 'asc' } } } })
  if (!meal) return NextResponse.json({ error: '记录不存在' }, { status: 404 })
  const userMessage = await prisma.mealMessage.create({ data: { mealId: meal.id, role: 'user', content } })
  try {
    const nutrition = await analyzeMeal(meal.imageData, [...meal.messages, userMessage], meal.nutritionJson)
    const [, assistantMessage] = await prisma.$transaction([
      prisma.meal.update({ where: { id: meal.id }, data: { nutritionJson: JSON.stringify(nutrition), status: 'DRAFT' } }),
      prisma.mealMessage.create({ data: { mealId: meal.id, role: 'assistant', content: nutrition.reply } }),
    ])
    return NextResponse.json({ nutrition, userMessage, assistantMessage })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : '分析失败', userMessage }, { status: 500 })
  }
}
