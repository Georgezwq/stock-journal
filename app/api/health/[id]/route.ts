import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hasHealthAccess } from '@/lib/health-access'

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 })

  const result = await prisma.healthRecord.deleteMany({
    where: { id: params.id },
  })
  if (result.count === 0) return NextResponse.json({ error: '记录不存在' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
