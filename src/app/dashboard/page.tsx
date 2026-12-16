'use client'

export const dynamic = 'force-dynamic'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { supabase, Activity, Completion } from '@/lib/supabase'
import { formatDate, shouldActivityAppearOnDate, getDaysInMonth, getMonthLabel } from '@/lib/utils'
import {
  CheckCircle2, Circle, Settings, LogOut, ChevronLeft, ChevronRight,
  Flame, Trophy, Target, Users
} from 'lucide-react'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, subMonths } from 'date-fns'

// ── types ────────────────────────────────────────────────────────────────────
type UserData = {
  userId: string
  displayName: string
  activities: Activity[]
  completions: Completion[]
  color: 'indigo' | 'rose'
}

// ── helpers ──────────────────────────────────────────────────────────────────
const COLOR = {
  indigo: {
    bg: 'bg-indigo-600', bgLight: 'bg-indigo-500/20', border: 'border-indigo-500/40',
    text: 'text-indigo-400', ring: 'ring-indigo-400', dot: 'bg-indigo-500',
    btn: 'bg-indigo-600 hover:bg-indigo-500',
    heat0: 'bg-gray-800', heat1: 'bg-indigo-950', heat2: 'bg-indigo-800',
    heat3: 'bg-indigo-600', heat4: 'bg-indigo-400',
    gradient: 'from-indigo-900/40 to-indigo-800/20',
  },
  rose: {
    bg: 'bg-rose-600', bgLight: 'bg-rose-500/20', border: 'border-rose-500/40',
    text: 'text-rose-400', ring: 'ring-rose-400', dot: 'bg-rose-500',
    btn: 'bg-rose-600 hover:bg-rose-500',
    heat0: 'bg-gray-800', heat1: 'bg-rose-950', heat2: 'bg-rose-800',
    heat3: 'bg-rose-600', heat4: 'bg-rose-400',
    gradient: 'from-rose-900/40 to-rose-800/20',
  },
}

function heatClass(done: number, total: number, color: 'indigo' | 'rose', isFuture: boolean) {
  if (isFuture) return COLOR[color].heat0
  if (total === 0) return COLOR[color].heat0
  const r = done / total
  if (r === 0) return COLOR[color].heat0
  if (r < 0.34) return COLOR[color].heat1
  if (r < 0.67) return COLOR[color].heat2
  if (r < 1) return COLOR[color].heat3
  return COLOR[color].heat4
}

// ── heatmap (GitHub-style, 52 weeks) ────────────────────────────────────────
function Heatmap({ data, color, today }: {
  data: Record<string, { done: number; total: number }>
  color: 'indigo' | 'rose'
  today: Date
}) {
  // Build 52 weeks × 7 days grid ending today
  const weeks: Date[][] = []
  const endDate = today
  const startDate = new Date(endDate)
  startDate.setDate(startDate.getDate() - 364)
  // align to Sunday
  startDate.setDate(startDate.getDate() - startDate.getDay())

  let d = new Date(startDate)
  while (d <= endDate) {
    const week: Date[] = []
    for (let i = 0; i < 7; i++) {
      week.push(new Date(d))
      d.setDate(d.getDate() + 1)
    }
    weeks.push(week)
  }

  const months: { label: string; col: number }[] = []
  weeks.forEach((week, i) => {
    const first = week[0]
    if (first.getDate() <= 7) {
      months.push({ label: format(first, 'MMM'), col: i })
    }
  })

  return (
    <div className="overflow-x-auto">
      <div className="inline-block">
        <div className="flex gap-0.5 mb-1">
          {months.map((m, i) => (
            <div key={i} className="text-[9px] text-gray-500" style={{ marginLeft: i === 0 ? `${m.col * 11}px` : undefined, width: '28px' }}>
              {m.label}
            </div>
          ))}
        </div>
        <div className="flex gap-0.5">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-0.5">
              {week.map((day, di) => {
                const key = formatDate(day)
                const { done = 0, total = 0 } = data[key] || {}
                const isFuture = day > today
                const isToday = key === formatDate(today)
                return (
                  <div
                    key={di}
                    title={`${format(day, 'MMM d')}: ${done}/${total}`}
                    className={`w-2.5 h-2.5 rounded-sm ${heatClass(done, total, color, isFuture)} ${isToday ? 'ring-1 ring-white/50' : ''}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1 mt-1 justify-end">
          <span className="text-[9px] text-gray-500">Less</span>
          {[0, 1, 2, 3, 4].map(l => (
            <div key={l} className={`w-2.5 h-2.5 rounded-sm ${['heat0','heat1','heat2','heat3','heat4'].map(k => COLOR[color][k as keyof typeof COLOR['indigo']] as string)[l]}`} />
          ))}
          <span className="text-[9px] text-gray-500">More</span>
        </div>
      </div>
    </div>
  )
}

// ── mini calendar ─────────────────────────────────────────────────────────────
function MiniCalendar({ userData, monthYear, onNavigate, today }: {
  userData: UserData
  monthYear: { year: number; month: number }
  onNavigate: (dir: -1 | 1) => void
  today: Date
}) {
  const { activities, completions, color } = userData
  const days = getDaysInMonth(monthYear.year, monthYear.month)
  const firstDow = days[0].getDay()

  const getScore = (day: Date) => {
    const dateStr = formatDate(day)
    const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, day))
    const done = acts.filter(a => completions.some(c => c.activity_id === a.id && c.completed_date === dateStr)).length
    return { done, total: acts.length }
  }

  return (
    <div className={`rounded-2xl border ${COLOR[color].border} bg-gray-900/50 p-4`}>
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => onNavigate(-1)} className="p-1 rounded text-gray-400 hover:text-white">
          <ChevronLeft size={14} />
        </button>
        <span className="text-xs font-semibold text-gray-300">{getMonthLabel(monthYear.year, monthYear.month)}</span>
        <button
          onClick={() => onNavigate(1)}
          disabled={monthYear.year === today.getFullYear() && monthYear.month === today.getMonth()}
          className="p-1 rounded text-gray-400 hover:text-white disabled:opacity-30"
        >
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <div key={i} className="text-center text-[9px] text-gray-500">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} />)}
        {days.map(day => {
          const { done, total } = getScore(day)
          const isFuture = day > today
          const isToday = formatDate(day) === formatDate(today)
          return (
            <div
              key={day.toISOString()}
              className={`aspect-square rounded flex flex-col items-center justify-center text-[9px]
                ${heatClass(done, total, color, isFuture)}
                ${isToday ? `ring-1 ${COLOR[color].ring}` : ''}`}
            >
              <span className={isFuture ? 'text-gray-600' : 'text-white/80'}>{day.getDate()}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── user column ───────────────────────────────────────────────────────────────
function UserColumn({ userData, today, monthYear, onNavigate, isMe, onToggle }: {
  userData: UserData
  today: Date
  monthYear: { year: number; month: number }
  onNavigate: (dir: -1 | 1) => void
  isMe: boolean
  onToggle: (activityId: string) => void
}) {
  const { activities, completions, color, displayName } = userData
  const c = COLOR[color]

  const todayStr = formatDate(today)
  const todayActs = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, today))
  const todayDone = todayActs.filter(a => completions.some(cp => cp.activity_id === a.id && cp.completed_date === todayStr)).length

  // streak
  let streak = 0
  const d = new Date(today)
  while (true) {
    const dStr = formatDate(d)
    const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, d))
    if (acts.length === 0) { d.setDate(d.getDate() - 1); continue }
    const done = acts.filter(a => completions.some(cp => cp.activity_id === a.id && cp.completed_date === dStr)).length
    if (done === acts.length) { streak++; d.setDate(d.getDate() - 1) } else break
  }

  // month points
  const monthPts = completions.filter(cp => {
    const dt = new Date(cp.completed_date)
    return dt.getFullYear() === monthYear.year && dt.getMonth() === monthYear.month
  }).length

  // heatmap data for past year
  const heatData: Record<string, { done: number; total: number }> = {}
  const start = new Date(today); start.setDate(start.getDate() - 364)
  for (let d2 = new Date(start); d2 <= today; d2.setDate(d2.getDate() + 1)) {
    const key = formatDate(d2)
    const acts = activities.filter(a => shouldActivityAppearOnDate(a.frequency, a.days_of_week, d2))
    const done = acts.filter(a => completions.some(cp => cp.activity_id === a.id && cp.completed_date === key)).length
    heatData[key] = { done, total: acts.length }
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Name + stats strip */}
      <div className={`rounded-2xl bg-gradient-to-br ${c.gradient} border ${c.border} p-4`}>
        <div className="flex items-center gap-2 mb-3">
          <div className={`w-2.5 h-2.5 rounded-full ${c.dot}`} />
          <span className="font-bold text-white text-base">{displayName}</span>
          {isMe && <span className="text-[10px] text-gray-400 bg-gray-800 px-1.5 py-0.5 rounded-full">You</span>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-gray-900/60 rounded-xl p-2.5 text-center">
            <div className="text-xl font-bold text-white">{todayDone}</div>
            <div className="text-[9px] text-gray-400 mt-0.5">Today</div>
          </div>
          <div className="bg-gray-900/60 rounded-xl p-2.5 text-center">
            <div className={`text-xl font-bold ${c.text}`}>{streak}</div>
            <div className="text-[9px] text-gray-400 mt-0.5">Streak 🔥</div>
          </div>
          <div className="bg-gray-900/60 rounded-xl p-2.5 text-center">
            <div className="text-xl font-bold text-yellow-400">{monthPts}</div>
            <div className="text-[9px] text-gray-400 mt-0.5">Month pts</div>
          </div>
        </div>
      </div>

      {/* Today checklist */}
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Today</p>
        <div className="space-y-1.5">
          {todayActs.length === 0 && (
            <p className="text-xs text-gray-600 py-2">No activities set up yet</p>
          )}
          {todayActs.map(act => {
            const done = completions.some(cp => cp.activity_id === act.id && cp.completed_date === todayStr)
            return (
              <button
                key={act.id}
                onClick={() => isMe && onToggle(act.id)}
                disabled={!isMe}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all
                  ${done ? `${c.bgLight} ${c.border}` : 'bg-gray-900/80 border-gray-800'}
                  ${isMe ? 'cursor-pointer hover:border-gray-600' : 'cursor-default'}`}
              >
                {done
                  ? <CheckCircle2 size={16} className={c.text} />
                  : <Circle size={16} className="text-gray-600" />}
                <span className={`text-xs font-medium flex-1 ${done ? 'line-through text-gray-400' : 'text-gray-200'}`}>
                  {act.name}
                </span>
                {done && <span className={`text-[10px] font-bold ${c.text}`}>+1</span>}
              </button>
            )
          })}
        </div>
      </div>

      {/* Mini calendar */}
      <MiniCalendar userData={userData} monthYear={monthYear} onNavigate={onNavigate} today={today} />

      {/* Heatmap */}
      <div className={`rounded-2xl border ${c.border} bg-gray-900/50 p-4`}>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Past Year</p>
        <Heatmap data={heatData} color={color} today={today} />
      </div>
    </div>
  )
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user, profile, partner, loading, signOut } = useAuth()
  const router = useRouter()
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [myActivities, setMyActivities] = useState<Activity[]>([])
  const [myCompletions, setMyCompletions] = useState<Completion[]>([])
  const [partnerActivities, setPartnerActivities] = useState<Activity[]>([])
  const [partnerCompletions, setPartnerCompletions] = useState<Completion[]>([])
  const [myMonth, setMyMonth] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [partnerMonth, setPartnerMonth] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [dataLoading, setDataLoading] = useState(true)

  useEffect(() => {
    if (!loading && !user) router.push('/login')
  }, [user, loading, router])

  const fetchUserData = useCallback(async (userId: string, monthY: { year: number; month: number }) => {
    // Fetch all completions for the year (for heatmap) + this month
    const yearAgo = formatDate(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()))
    const [{ data: acts }, { data: comps }] = await Promise.all([
      supabase.from('activities').select('*').eq('user_id', userId).eq('is_active', true).order('created_at'),
      supabase.from('completions').select('*').eq('user_id', userId).gte('completed_date', yearAgo),
    ])
    return { acts: acts || [], comps: comps || [] }
  }, [today])

  useEffect(() => {
    if (!user) return
    setDataLoading(true)
    Promise.all([
      fetchUserData(user.id, myMonth),
      partner ? fetchUserData(partner.id, partnerMonth) : Promise.resolve({ acts: [], comps: [] }),
    ]).then(([mine, theirs]) => {
      setMyActivities(mine.acts)
      setMyCompletions(mine.comps)
      setPartnerActivities(theirs.acts)
      setPartnerCompletions(theirs.comps)
      setDataLoading(false)
    })
  }, [user, partner, myMonth, partnerMonth])

  const toggleMyActivity = async (activityId: string) => {
    if (!user) return
    const dateStr = formatDate(today)
    const existing = myCompletions.find(c => c.activity_id === activityId && c.completed_date === dateStr)
    if (existing) {
      await supabase.from('completions').delete().eq('id', existing.id)
      setMyCompletions(prev => prev.filter(c => c.id !== existing.id))
    } else {
      const { data } = await supabase.from('completions').insert({
        user_id: user.id, activity_id: activityId, completed_date: dateStr,
      }).select().single()
      if (data) setMyCompletions(prev => [...prev, data])
    }
  }

  const navigateMyMonth = (dir: -1 | 1) => {
    setMyMonth(prev => {
      const d = new Date(prev.year, prev.month + dir)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  const navigatePartnerMonth = (dir: -1 | 1) => {
    setPartnerMonth(prev => {
      const d = new Date(prev.year, prev.month + dir)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  if (loading || !user) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  const myData: UserData = {
    userId: user.id,
    displayName: profile?.display_name || user.email?.split('@')[0] || 'You',
    activities: myActivities,
    completions: myCompletions,
    color: 'indigo',
  }

  const partnerData: UserData | null = partner ? {
    userId: partner.id,
    displayName: partner.display_name,
    activities: partnerActivities,
    completions: partnerCompletions,
    color: 'rose',
  } : null

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">🎯</span>
            <div>
              <h1 className="font-bold text-base leading-tight">Activity Tracker</h1>
              <p className="text-[10px] text-gray-500">{format(today, 'EEEE, MMMM d, yyyy')}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {!partner && (
              <button
                onClick={() => router.push('/settings')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-amber-400 bg-amber-900/30 border border-amber-700/50 rounded-lg hover:bg-amber-900/50 transition-colors"
              >
                <Users size={12} /> Link partner
              </button>
            )}
            <button onClick={() => router.push('/activities')} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors" title="Manage activities">
              <Settings size={18} />
            </button>
            <button onClick={signOut} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors" title="Sign out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5">
        {dataLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className={`grid gap-5 ${partnerData ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'}`}>
            <UserColumn
              userData={myData}
              today={today}
              monthYear={myMonth}
              onNavigate={navigateMyMonth}
              isMe={true}
              onToggle={toggleMyActivity}
            />
            {partnerData && (
              <UserColumn
                userData={partnerData}
                today={today}
                monthYear={partnerMonth}
                onNavigate={navigatePartnerMonth}
                isMe={false}
                onToggle={() => {}}
              />
            )}
          </div>
        )}

        {!partner && !dataLoading && (
          <div className="mt-6 text-center bg-gray-900 border border-gray-800 rounded-2xl p-6">
            <Users className="mx-auto mb-2 text-gray-600" size={28} />
            <p className="text-gray-400 text-sm font-medium">No partner linked yet</p>
            <p className="text-gray-600 text-xs mt-1">Go to Settings to link your partner's account so you can see each other's progress</p>
            <button onClick={() => router.push('/settings')} className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium transition-colors">
              Link Partner →
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
