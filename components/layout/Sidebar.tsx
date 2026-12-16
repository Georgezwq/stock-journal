'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  BookOpen,
  BarChart2,
  TrendingUp,
  Search,
  Star,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  LogOut,
  LogIn,
  HeartPulse,
  Gamepad2,
  Activity,
} from 'lucide-react'
import { useState } from 'react'
import { useSession, signOut } from 'next-auth/react'

const navItems = [
  { href: '/', label: '仪表盘', icon: LayoutDashboard },
  { href: '/trades', label: '交易记录', icon: BookOpen },
  { href: '/review', label: '复盘分析', icon: BarChart2 },
  { href: '/market', label: '行情数据', icon: TrendingUp },
  { href: '/watchlist', label: '自选股', icon: Star },
  { href: '/scanner', label: '选股扫描', icon: Search },
  { href: '/health', label: '健康记录', icon: HeartPulse },
  { href: '/entertainment', label: '休闲娱乐', icon: Gamepad2 },
  { href: '/eastmoney', label: '东方财富', icon: Activity },
  { href: '/chat', label: '聊天室', icon: MessageCircle },
]

export default function Sidebar() {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const { data: session } = useSession()

  return (
    <>
      {/* 桌面端侧边栏 */}
      <aside
        className={`relative hidden md:flex flex-col h-screen bg-gray-900 text-white transition-all duration-300 ${
          collapsed ? 'w-16' : 'w-56'
        }`}
      >
        {/* Logo */}
        <div className="flex items-center h-16 px-4 border-b border-gray-700">
          <TrendingUp className="w-6 h-6 text-blue-400 flex-shrink-0" />
          {!collapsed && (
            <span className="ml-3 font-bold text-lg truncate">美股复盘</span>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-4 py-3 mx-2 rounded-lg mb-1 transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            )
          })}
        </nav>

        {/* 用户区 */}
        <div className="border-t border-gray-700 p-3">
          {session ? (
            <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : ''}`}>
              <span className="text-xl shrink-0">{(session.user as { avatar?: string })?.avatar || '😊'}</span>
              {!collapsed && (
                <>
                  <span className="text-sm text-gray-300 truncate flex-1">{session.user?.name}</span>
                  <button
                    onClick={() => signOut({ callbackUrl: '/login' })}
                    className="p-1.5 text-gray-500 hover:text-white transition-colors shrink-0"
                    title="退出登录"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className={`flex items-center gap-2 px-2 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors ${collapsed ? 'justify-center' : ''}`}
            >
              <LogIn className="w-5 h-5 shrink-0" />
              {!collapsed && <span className="text-sm">登录</span>}
            </Link>
          )}
        </div>

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="absolute -right-3 top-20 bg-gray-700 rounded-full p-1 hover:bg-gray-600 transition-colors z-10"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </aside>

      {/* 移动端底部导航栏 */}
      {!pathname.startsWith('/health') && !pathname.startsWith('/exercise') && <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-gray-900 border-t border-gray-700 flex items-center">
        {navItems.filter(i => i.href !== '/scanner').map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <Link
              key={href}
              href={href}
              className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 transition-colors ${
                active ? 'text-blue-400' : 'text-gray-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-tight">{label}</span>
            </Link>
          )
        })}
      </nav>}
    </>
  )
}
