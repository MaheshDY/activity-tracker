'use client'

import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, ListChecks, BarChart2, Settings, LogOut, Heart } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'

const NAV = [
  { label: 'Overview',   href: '/dashboard',   icon: LayoutDashboard },
  { label: 'Activities', href: '/activities',  icon: ListChecks },
  { label: 'Progress',   href: '/progress',    icon: BarChart2 },
  { label: 'Settings',   href: '/settings',    icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, profile, partner, signOut } = useAuth()

  const myInitial = (profile?.display_name || user?.email || 'M')[0].toUpperCase()
  const partnerInitial = (partner?.display_name || 'S')[0].toUpperCase()
  const myName = profile?.display_name || user?.email?.split('@')[0] || 'You'
  const partnerName = partner?.display_name || 'Partner'

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-56 bg-white border-r border-gray-100 min-h-screen fixed left-0 top-0 z-30">
        {/* logo */}
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-gray-100">
          <div className="relative">
            <div className="w-8 h-8 rounded-xl bg-purple-600 flex items-center justify-center text-white font-bold text-sm">✓</div>
            <div className="absolute -right-1 -bottom-1 w-4 h-4 rounded-md bg-pink-400 flex items-center justify-center text-white text-[9px] font-bold">✓</div>
          </div>
          <div className="leading-tight">
            <div className="font-black text-gray-900 text-sm">Activity</div>
            <div className="font-black text-gray-900 text-sm">Tracker</div>
          </div>
        </div>

        {/* nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV.map(({ label, href, icon: Icon }) => {
            const active = pathname === href
            return (
              <button key={href} onClick={() => router.push(href)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors
                  ${active ? 'bg-purple-50 text-purple-700' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}`}>
                <Icon size={18} className={active ? 'text-purple-600' : ''} />
                {label}
              </button>
            )
          })}
        </nav>

        {/* users + logout */}
        <div className="px-3 py-4 border-t border-gray-100 space-y-2">
          <div className="flex items-center gap-2 px-3 py-2">
            <div className="w-7 h-7 rounded-full bg-purple-100 flex items-center justify-center text-purple-700 font-bold text-xs">{myInitial}</div>
            <span className="text-sm font-semibold text-gray-700 flex-1 truncate">{myName}</span>
          </div>
          {partner && (
            <div className="flex items-center gap-2 px-3 py-2">
              <div className="w-7 h-7 rounded-full bg-pink-100 flex items-center justify-center text-pink-700 font-bold text-xs">{partnerInitial}</div>
              <span className="text-sm font-semibold text-gray-500 flex-1 truncate">{partnerName}</span>
              <Heart size={14} className="text-pink-400" />
            </div>
          )}
          <button onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 flex">
        {NAV.map(({ label, href, icon: Icon }) => {
          const active = pathname === href
          return (
            <button key={href} onClick={() => router.push(href)}
              className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition-colors
                ${active ? 'text-purple-600' : 'text-gray-400'}`}>
              <Icon size={20} />
              {label}
            </button>
          )
        })}
      </nav>
    </>
  )
}
