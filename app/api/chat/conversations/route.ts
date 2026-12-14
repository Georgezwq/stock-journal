import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

type Friend = { id: string; nickname: string; avatar: string | null }
type Friendship = {
  requesterId: string
  receiverId: string
  createdAt: Date
  requester: Friend
  receiver: Friend
}
type FriendConversation = { friend: Friend; friendshipCreatedAt: Date }
type RoomResult = {
  id: string; name: string; createdAt: Date
  _count: { members: number }
  messages: Array<{ content: string; createdAt: Date; user: { nickname: string } }>
  members: Array<{ lastReadAt: Date | null }>
}

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ error: '未登录' }, { status: 401 })
  const me = session.user.id

  const [friendships, rooms] = await Promise.all([
    prisma.friendship.findMany({
      where: { status: 'ACCEPTED', OR: [{ requesterId: me }, { receiverId: me }] },
      include: {
        requester: { select: { id: true, nickname: true, avatar: true } },
        receiver: { select: { id: true, nickname: true, avatar: true } },
      },
    }),
    prisma.room.findMany({
      include: {
        _count: { select: { members: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { user: { select: { nickname: true } } } },
        members: { where: { userId: me }, select: { lastReadAt: true } },
      },
    }),
  ])

  const friends: FriendConversation[] = friendships.map((item: Friendship) => ({
    friend: item.requesterId === me ? item.receiver : item.requester,
    friendshipCreatedAt: item.createdAt,
  }))
  const direct = await Promise.all(friends.map(async ({ friend, friendshipCreatedAt }: FriendConversation) => {
    const [latest, unread] = await Promise.all([
      prisma.directMessage.findFirst({
        where: { OR: [{ senderId: me, receiverId: friend.id }, { senderId: friend.id, receiverId: me }] },
        orderBy: { createdAt: 'desc' },
        select: { content: true, createdAt: true, senderId: true },
      }),
      prisma.directMessage.count({ where: { senderId: friend.id, receiverId: me, readAt: null } }),
    ])
    return {
      kind: 'dm' as const,
      id: friend.id,
      title: friend.nickname,
      avatar: friend.avatar,
      preview: latest ? `${latest.senderId === me ? '我: ' : ''}${latest.content}` : '开始聊天',
      latestAt: latest?.createdAt ?? friendshipCreatedAt,
      unread,
    }
  }))

  const roomItems = await Promise.all(rooms.map(async (room: RoomResult) => {
    const latest = room.messages[0]
    const lastReadAt = room.members[0]?.lastReadAt
    const unread = latest ? await prisma.message.count({
      where: {
        roomId: room.id,
        userId: { not: me },
        ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
      },
    }) : 0
    return {
      kind: 'room' as const,
      id: room.id,
      title: room.name,
      avatar: null,
      preview: latest ? `${latest.user.nickname}: ${latest.content}` : '还没有消息',
      latestAt: latest?.createdAt ?? room.createdAt,
      unread,
      memberCount: room._count.members,
    }
  }))

  return NextResponse.json([...roomItems, ...direct].sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime()))
}
