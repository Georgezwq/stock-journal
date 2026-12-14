import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'
import type { Prisma } from '@prisma/client'

export const preferredRegion = 'sin1'

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })
  const set = await prisma.exerciseSet.findFirst({ where: { id: params.id }, include: { record: true } })
  if (!set) return NextResponse.json({ error: '记录不存在' }, { status: 404 })
  const record = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.exerciseSet.delete({ where: { id: set.id } })
    await tx.exerciseRecord.update({ where: { id: set.recordId }, data: { pushups: Math.max(0, (set.record.pushups || 0) - (set.exerciseType === 'pushups' ? set.count : 0)) } })
    return tx.exerciseRecord.findUniqueOrThrow({ where: { id: set.recordId }, include: { sets: { orderBy: { recordedAt: 'desc' } } } })
  })
  return NextResponse.json(record)
}
