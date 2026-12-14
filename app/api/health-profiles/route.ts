import { NextResponse } from 'next/server'
import { hasHealthAccess } from '@/lib/health-access'
import { prisma } from '@/lib/db'
export const preferredRegion = 'sin1'
export async function GET() { if (!hasHealthAccess()) return NextResponse.json({ error: '请先输入共享密码' }, { status: 401 }); return NextResponse.json(await prisma.healthProfile.findMany({ orderBy: { createdAt: 'asc' } })) }
