import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export async function POST(_: Request, { params }: { params: { roomId: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: '未登录' }, { status: 401 })
  await prisma.roomMember.upsert({
    where: { roomId_userId: { roomId: params.roomId, userId: session.user.id } },
    create: { roomId: params.roomId, userId: session.user.id, lastReadAt: new Date() },
    update: { lastReadAt: new Date() },
  })
  return NextResponse.json({ ok: true })
}
